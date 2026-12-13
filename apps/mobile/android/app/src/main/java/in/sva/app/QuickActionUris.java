package in.sva.app;

final class QuickActionUris {
    static final String[] ACTIONS = {"talk", "record", "sos"};

    private QuickActionUris() {}

    static String uriFor(String action) {
        if ("talk".equals(action) || "record".equals(action) || "sos".equals(action)) {
            return "in.sva.app://open/" + action;
        }
        return null;
    }
}
