package io.github.anotherpeoplehere.pokereport;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * What the browser does for files and the browser inside the app does not (window.Capacitor.Plugins.Files):
 * share a picture or a text with the other apps, save a file in Download, print a page or save it as PDF.
 * The site sends the file as base64 ({data, name, mime}).
 */
@CapacitorPlugin(name = "Files")
public class FilesPlugin extends Plugin {
    /** A file (or only a text) to the share sheet of the phone: {data?, name?, mime?, title?, text?}. */
    @PluginMethod
    public void share(PluginCall call) {
        try {
            String data = call.getString("data"), text = call.getString("text"), title = call.getString("title", "Poke Report");
            Intent send = new Intent(Intent.ACTION_SEND);
            if (data != null) {
                File dir = new File(getContext().getCacheDir(), "share");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("cartella non creata");
                File f = new File(dir, safe(call.getString("name", "poke-report.png")));
                try (FileOutputStream out = new FileOutputStream(f)) { out.write(Base64.decode(data, Base64.DEFAULT)); }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                send.setType(call.getString("mime", "image/png"));
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } else send.setType("text/plain");
            if (text != null) send.putExtra(Intent.EXTRA_TEXT, text);
            send.putExtra(Intent.EXTRA_SUBJECT, title);
            Intent chooser = Intent.createChooser(send, title);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Exception e) { call.reject("condivisione non riuscita", e); }
    }

    /** A file in the Download folder of the phone: {data, name, mime}. Before Android 10 it goes to the share sheet. */
    @PluginMethod
    public void save(PluginCall call) {
        String data = call.getString("data"), name = safe(call.getString("name", "poke-report")), mime = call.getString("mime", "application/octet-stream");
        if (data == null) { call.reject("nessun file"); return; }
        if (Build.VERSION.SDK_INT < 29) { share(call); return; }
        try {
            ContentResolver cr = getContext().getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, "Download/Poke Report");
            Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new Exception("file non creato");
            try (OutputStream out = cr.openOutputStream(uri)) {
                if (out == null) throw new Exception("file non aperto");
                out.write(Base64.decode(data, Base64.DEFAULT));
            }
            JSObject r = new JSObject();
            r.put("folder", "Download/Poke Report");
            r.put("name", name);
            call.resolve(r);
        } catch (Exception e) { call.reject("salvataggio non riuscito", e); }
    }

    /** A page to print or save as PDF with the print service of the phone: {html, name}. */
    @PluginMethod
    public void print(PluginCall call) {
        String html = call.getString("html"), name = safe(call.getString("name", "Poke Report"));
        if (html == null) { call.reject("nessuna pagina"); return; }
        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                Context ctx = getActivity();
                WebView w = new WebView(ctx);
                w.getSettings().setJavaScriptEnabled(false);
                w.setWebViewClient(new WebViewClient() {
                    private boolean done = false;
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        if (done) return;
                        done = true;
                        PrintManager pm = (PrintManager) ctx.getSystemService(Context.PRINT_SERVICE);
                        PrintDocumentAdapter a = view.createPrintDocumentAdapter(name);
                        pm.print(name, a, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                        call.resolve();
                    }
                });
                w.loadDataWithBaseURL(call.getString("base", "https://anotherpeoplehere.github.io/"), html, "text/html", "UTF-8", null);
            } catch (Exception e) { call.reject("stampa non riuscita", e); }
        });
    }

    private static String safe(String n) { return n.replaceAll("[\\\\/:*?\"<>|]+", "-"); }
}
