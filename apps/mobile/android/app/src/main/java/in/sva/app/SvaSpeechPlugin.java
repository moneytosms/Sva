package in.sva.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Arrays;
import java.util.Base64;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.Callable;
import java.util.concurrent.CancellationException;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.function.BiConsumer;

// Deliberately NOT registered in MainActivity. ADR 0018 has no approved pins or engine.
// An arbitrary file in assets/speech/ must never make the device appear ready.
@CapacitorPlugin(name = "SvaSpeech")
public final class SvaSpeechPlugin extends Plugin {
    private final Requests<JSObject> requests = new Requests<>();

    enum Failure {
        ASSET_MISSING("On-device speech is unavailable."),
        TOO_LONG("The speech input is too long."),
        CANCELLED("Speech was cancelled."),
        ENGINE_ERROR("Speech could not be processed.");

        final String message;
        Failure(String message) { this.message = message; }
    }

    static String missingReason(String locale, String kind) {
        return ("en-IN".equals(locale) || "ml-IN".equals(locale) || "hi-IN".equals(locale))
            && ("stt".equals(kind) || "tts".equals(kind)) ? "asset_missing" : "unsupported_device";
    }

    private static boolean validId(String id) {
        return id != null && !id.isEmpty() && id.length() <= 128 && !id.trim().isEmpty();
    }

    @PluginMethod
    public void readiness(PluginCall call) {
        if (!validId(call.getString("requestId"))) {
            reject(call, Failure.ENGINE_ERROR);
            return;
        }
        JSObject result = new JSObject();
        result.put("state", "missing");
        result.put("reason", missingReason(call.getString("locale"), call.getString("kind")));
        call.resolve(result);
    }

    // Bounds apply before decoding or scanning untrusted WebView input.
    static Failure checkPcm(String encoded) {
        final int maxBytes = 30 * 16_000 * 2;
        if (encoded == null || encoded.isEmpty()) return Failure.ENGINE_ERROR;
        if (encoded.length() > 4 * ((maxBytes + 2) / 3)) return Failure.TOO_LONG;
        try {
            byte[] pcm = Base64.getDecoder().decode(encoded);
            try {
                if (pcm.length > maxBytes) return Failure.TOO_LONG;
                if (pcm.length == 0 || pcm.length % 2 != 0) return Failure.ENGINE_ERROR;
                return null;
            } finally {
                Arrays.fill(pcm, (byte) 0);
            }
        } catch (IllegalArgumentException invalid) {
            return Failure.ENGINE_ERROR;
        }
    }

    static Failure checkText(String text) {
        if (text == null || text.isEmpty()) return Failure.ENGINE_ERROR;
        if (text.length() > 1_000 || text.codePointCount(0, text.length()) > 500) return Failure.TOO_LONG;
        for (int i = 0; i < text.length();) {
            int cp = text.codePointAt(i);
            if (cp >= Character.MIN_SURROGATE && cp <= Character.MAX_SURROGATE) return Failure.ENGINE_ERROR;
            i += Character.charCount(cp);
        }
        return text.trim().isEmpty() ? Failure.ENGINE_ERROR : null;
    }

    @PluginMethod
    public void transcribe(PluginCall call) {
        submit(call, () -> checkPcm(call.getString("pcmBase64")));
    }

    @PluginMethod
    public void synthesize(PluginCall call) {
        submit(call, () -> checkText(call.getString("text")));
    }

    private static void reject(PluginCall call, Failure failure) {
        call.reject(failure.message, failure.name());
    }

    private void submit(PluginCall call, Callable<Failure> validate) {
        requests.start(call.getString("requestId"), () -> {
            Failure error = validate.call();
            if (error != null) throw new Unavailable(error);
            // No adapter or version can be supplied by JS. Keep valid input local and fail closed.
            throw new Unavailable(Failure.ASSET_MISSING);
        }, (result, failure) -> {
            if (failure != null) reject(call, failure);
            else call.resolve(result);
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        String id = call.getString("requestId");
        if (!validId(id)) {
            reject(call, Failure.ENGINE_ERROR);
            return;
        }
        requests.cancel(id);
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        requests.close();
        super.handleOnDestroy();
    }

    static final class Unavailable extends Exception {
        private static final long serialVersionUID = 1L;
        final Failure failure;
        Unavailable(Failure failure) { this.failure = failure; }
    }

    // One operation per bridge. Cancellation wins against a late result; a cancelled
    // task cannot remove a later request that reuses the same ID.
    static final class Requests<T> implements AutoCloseable {
        private final ThreadPoolExecutor worker = new ThreadPoolExecutor(
            1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(1));
        private FutureTask<T> active;
        private String activeId;

        synchronized void start(String id, Callable<T> work, BiConsumer<T, Failure> finish) {
            if (!validId(id) || active != null || worker.isShutdown()) {
                finish.accept(null, Failure.ENGINE_ERROR);
                return;
            }
            activeId = id;
            active = new FutureTask<T>(work) {
                @Override protected void done() {
                    synchronized (Requests.this) {
                        if (active != this) return;
                        active = null;
                        activeId = null;
                    }
                    T result = null;
                    Failure failure = null;
                    try {
                        result = get();
                    } catch (CancellationException cancelled) {
                        failure = Failure.CANCELLED;
                    } catch (InterruptedException interrupted) {
                        Thread.currentThread().interrupt();
                        failure = Failure.CANCELLED;
                    } catch (ExecutionException rejected) {
                        failure = rejected.getCause() instanceof Unavailable
                            ? ((Unavailable) rejected.getCause()).failure : Failure.ENGINE_ERROR;
                    }
                    finish.accept(result, failure);
                }
            };
            try {
                worker.execute(active);
            } catch (RejectedExecutionException busy) {
                active = null;
                activeId = null;
                finish.accept(null, Failure.ENGINE_ERROR);
            }
        }

        synchronized void cancel(String id) {
            if (active != null && activeId.equals(id)) {
                worker.remove(active);
                active.cancel(true);
            }
        }

        @Override public synchronized void close() {
            worker.shutdown();
            if (active != null) active.cancel(true);
            worker.shutdownNow();
        }
    }
}
