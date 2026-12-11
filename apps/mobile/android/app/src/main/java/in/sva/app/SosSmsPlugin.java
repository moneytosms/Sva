package in.sva.app;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.provider.Telephony;
import android.telephony.SmsManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

// Sends the fixed SOS text silently to contacts the person opted in. Never logs numbers or text.
@CapacitorPlugin(name = "SosSms", permissions = { @Permission(strings = { Manifest.permission.SEND_SMS }, alias = "sms") })
public class SosSmsPlugin extends Plugin {

    private JSObject permissionResult() {
        JSObject result = new JSObject();
        result.put("granted", getPermissionState("sms") == PermissionState.GRANTED);
        return result;
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        call.resolve(permissionResult());
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            call.resolve(permissionResult());
            return;
        }
        requestPermissionForAlias("sms", call, "permissionCallback");
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        call.resolve(permissionResult());
    }

    @PluginMethod
    public void send(PluginCall call) {
        String body = call.getString("body");
        JSArray to = call.getArray("to");
        if (body == null || body.isEmpty() || to == null || to.length() == 0) {
            call.reject("invalid");
            return;
        }
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            call.reject("permission");
            return;
        }
        int sent = 0;
        try {
            SmsManager manager = getContext().getSystemService(SmsManager.class);
            ArrayList<String> parts = manager.divideMessage(body);
            for (int i = 0; i < to.length(); i++) {
                String number = to.getString(i);
                if (number == null || number.isEmpty()) continue;
                manager.sendMultipartTextMessage(number, null, parts, null, null);
                sent++;
            }
        } catch (Exception e) {
            call.reject("failed");
            return;
        }
        JSObject result = new JSObject();
        result.put("sent", sent);
        call.resolve(result);
    }

    // Opens the default SMS app with the text filled in. A plain sms: link can be taken by WhatsApp, which drops the body.
    @PluginMethod
    public void compose(PluginCall call) {
        String to = call.getString("to");
        String body = call.getString("body");
        if (to == null || to.isEmpty() || body == null) {
            call.reject("invalid");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(to)));
            intent.putExtra("sms_body", body);
            String pkg = Telephony.Sms.getDefaultSmsPackage(getContext());
            if (pkg != null) intent.setPackage(pkg);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("failed");
        }
    }
}
