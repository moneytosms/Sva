package in.sva.app;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SosSmsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getBridge().getWebView().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return super.shouldInterceptRequest(view, withDirectoryIndex(request));
            }
        });
    }

    // Capacitor answers extensionless paths with the root index.html (SPA mode). The web UI is a
    // multi-page export, so "/medicines/" must be served from medicines/index.html.
    private static WebResourceRequest withDirectoryIndex(WebResourceRequest request) {
        Uri url = request.getUrl();
        String path = url.getPath();
        if (!request.isForMainFrame() || path == null || path.equals("/") || !path.endsWith("/")) return request;
        Uri index = url.buildUpon().path(path + "index.html").build();
        return new WebResourceRequest() {
            @Override
            public Uri getUrl() { return index; }
            @Override
            public boolean isForMainFrame() { return true; }
            @Override
            public boolean isRedirect() { return request.isRedirect(); }
            @Override
            public boolean hasGesture() { return request.hasGesture(); }
            @Override
            public String getMethod() { return request.getMethod(); }
            @Override
            public Map<String, String> getRequestHeaders() { return request.getRequestHeaders(); }
        };
    }
}
