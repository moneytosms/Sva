package in.sva.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

public final class QuickActionsWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        // Every instance is identical. Only the app can show personal data or start an action.
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quick_actions);
        int[] buttons = {R.id.widget_talk, R.id.widget_record, R.id.widget_sos};
        for (int i = 0; i < buttons.length; i++) {
            String uri = QuickActionUris.uriFor(QuickActionUris.ACTIONS[i]);
            if (uri == null) continue;
            Intent intent = new Intent(context, MainActivity.class)
                .setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse(uri));
            PendingIntent open = PendingIntent.getActivity(context, i, intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            views.setOnClickPendingIntent(buttons[i], open);
        }
        manager.updateAppWidget(appWidgetIds, views);
    }
}
