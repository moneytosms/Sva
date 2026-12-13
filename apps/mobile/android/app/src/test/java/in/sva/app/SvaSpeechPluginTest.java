package in.sva.app;

import static in.sva.app.SvaSpeechPlugin.Failure.*;
import static org.junit.Assert.*;

import com.getcapacitor.PluginCall;
import java.util.Base64;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.Test;

public class SvaSpeechPluginTest {
    @Test public void noApprovedLocaleOrKindReportsReady() {
        for (String locale : new String[]{"en-IN", "hi-IN", "ml-IN"}) {
            for (String kind : new String[]{"stt", "tts"}) {
                assertEquals("asset_missing", SvaSpeechPlugin.missingReason(locale, kind));
            }
        }
        assertEquals("unsupported_device", SvaSpeechPlugin.missingReason("fr-FR", "stt"));
        assertEquals("unsupported_device", SvaSpeechPlugin.missingReason("en-IN", null));
    }

    @Test public void pcmIsBoundedBeforeDecodingAndRequiresWholeSamples() {
        assertNull(SvaSpeechPlugin.checkPcm(Base64.getEncoder().encodeToString(new byte[960_000])));
        assertEquals(TOO_LONG, SvaSpeechPlugin.checkPcm(Base64.getEncoder().encodeToString(new byte[960_002])));
        assertEquals(ENGINE_ERROR, SvaSpeechPlugin.checkPcm(null));
        assertEquals(ENGINE_ERROR, SvaSpeechPlugin.checkPcm(""));
        assertEquals(ENGINE_ERROR, SvaSpeechPlugin.checkPcm("AA=="));
        assertEquals(ENGINE_ERROR, SvaSpeechPlugin.checkPcm("!!invalid!!"));
    }

    @Test public void textLimitCountsUnicodeCodePointsNotUtf16Units() {
        String full = new String(Character.toChars(0x10000)).repeat(500);
        assertNull(SvaSpeechPlugin.checkText(full));
        assertEquals(TOO_LONG, SvaSpeechPlugin.checkText(full + "a"));
        assertEquals(TOO_LONG, SvaSpeechPlugin.checkText("a".repeat(501)));
        assertEquals(ENGINE_ERROR, SvaSpeechPlugin.checkText(" "));
        assertEquals(ENGINE_ERROR, SvaSpeechPlugin.checkText("\ud800"));
    }

    // Exercise the bridge entry points without using Android JSON stubs or a model.
    private static final class Call extends PluginCall {
        final CompletableFuture<String> error = new CompletableFuture<>();
        Call() { super(null, "SvaSpeech", "1", "test", null); }

        @Override public String getString(String key) {
            if ("requestId".equals(key)) return "test-id";
            if ("locale".equals(key)) return "en-IN";
            if ("pcmBase64".equals(key)) return "AAA=";
            return "synthetic";
        }
        @Override public void reject(String message, String code) {
            error.complete(code + ":" + message);
        }
    }

    @Test public void validCallsFailClosedWithoutEchoingInput() throws Exception {
        SvaSpeechPlugin plugin = new SvaSpeechPlugin();
        try {
            Call stt = new Call();
            plugin.transcribe(stt);
            assertEquals("ASSET_MISSING:On-device speech is unavailable.", stt.error.get(2, TimeUnit.SECONDS));
            Call tts = new Call();
            plugin.synthesize(tts);
            assertEquals("ASSET_MISSING:On-device speech is unavailable.", tts.error.get(2, TimeUnit.SECONDS));
        } finally {
            plugin.handleOnDestroy();
        }
    }

    @Test public void cancellationMatchesRequestAndSettlesOnceDespiteLateReturn() throws Exception {
        try (SvaSpeechPlugin.Requests<String> requests = new SvaSpeechPlugin.Requests<>()) {
            CountDownLatch started = new CountDownLatch(1);
            CountDownLatch end = new CountDownLatch(1);
            AtomicInteger completions = new AtomicInteger();
            CompletableFuture<SvaSpeechPlugin.Failure> failure = new CompletableFuture<>();
            requests.start("a", () -> {
                started.countDown();
                try { end.await(2, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
                return "late";
            }, (result, error) -> { completions.incrementAndGet(); failure.complete(error); });
            assertTrue(started.await(2, TimeUnit.SECONDS));
            requests.cancel("other");
            assertFalse(failure.isDone());
            requests.start("a", () -> "duplicate", (v, error) -> assertEquals(ENGINE_ERROR, error));
            requests.cancel("a");
            requests.cancel("a");
            assertEquals(CANCELLED, failure.get(2, TimeUnit.SECONDS));
            end.countDown();
            CompletableFuture<String> next = new CompletableFuture<>();
            requests.start("a", () -> "next", (value, error) -> next.complete(value));
            assertEquals("next", next.get(2, TimeUnit.SECONDS));
            assertEquals(1, completions.get());
        }
    }

    @Test public void destroyCancelsWorkAndRefusesNewJobs() throws Exception {
        SvaSpeechPlugin.Requests<String> requests = new SvaSpeechPlugin.Requests<>();
        CompletableFuture<SvaSpeechPlugin.Failure> failure = new CompletableFuture<>();
        requests.start("a", () -> { Thread.sleep(10_000); return "late"; },
            (value, error) -> failure.complete(error));
        requests.close();
        assertEquals(CANCELLED, failure.get(2, TimeUnit.SECONDS));
        requests.start("b", () -> "not run", (value, error) -> assertEquals(ENGINE_ERROR, error));
    }
}
