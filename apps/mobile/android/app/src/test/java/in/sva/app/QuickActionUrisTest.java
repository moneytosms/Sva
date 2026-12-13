package in.sva.app;

import static org.junit.Assert.*;
import org.junit.Test;

public class QuickActionUrisTest {
    @Test
    public void mapsButtonsInLayoutOrder() {
        assertArrayEquals(new String[]{"talk", "record", "sos"}, QuickActionUris.ACTIONS);
        assertEquals("in.sva.app://open/talk", QuickActionUris.uriFor("talk"));
        assertEquals("in.sva.app://open/record", QuickActionUris.uriFor("record"));
        assertEquals("in.sva.app://open/sos", QuickActionUris.uriFor("sos"));
    }

    @Test
    public void rejectsOtherActionsAndPayloads() {
        for (String action : new String[]{null, "", "share", "SOS", " talk", "record/now", "sos?send=1", "talk#profile"}) {
            assertNull(QuickActionUris.uriFor(action));
        }
    }
}
