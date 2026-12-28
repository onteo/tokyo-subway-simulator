package com.onteo.metrosimulator;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;
import com.google.android.gms.games.SnapshotsClient;
import com.google.android.gms.games.snapshot.Snapshot;
import com.google.android.gms.games.snapshot.SnapshotMetadataChange;
import com.google.android.gms.tasks.Task;
import java.nio.charset.StandardCharsets;

/**
 * Keeps small saved-game strings in the player's Play Games account, so "My trips" follows
 * them to a new phone and survives a reinstall. A player without a Play Games profile, or
 * one who is signed out, gets a rejected call and the game carries on with the phone's copy.
 */
@CapacitorPlugin(name = "CloudSave")
public class CloudSavePlugin extends Plugin {
    private interface Work { void with(SnapshotsClient client, Snapshot snapshot) throws Exception; }

    @Override
    public void load() {
        PlayGamesSdk.initialize(getContext());
    }

    /** Saved game names allow letters, digits and -._~ only. */
    private static String name(String key) {
        return key.replaceAll("[^a-zA-Z0-9._~-]", "_");
    }

    private void open(PluginCall call, boolean create, Work work) {
        String key = call.getString("key");
        if (key == null) { call.reject("key is required"); return; }
        PlayGames.getGamesSignInClient(getActivity()).isAuthenticated().addOnCompleteListener(auth -> {
            if (!auth.isSuccessful() || !auth.getResult().isAuthenticated()) { call.reject("signed out"); return; }
            SnapshotsClient client = PlayGames.getSnapshotsClient(getActivity());
            // Two devices that saved apart: take the newer copy. The game joins it with its own book anyway.
            client.open(name(key), create, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED)
                .addOnCompleteListener(opened -> {
                    try {
                        if (!opened.isSuccessful()) {
                            // Nothing saved yet under this name.
                            if (!create) { work.with(client, null); return; }
                            call.reject("open failed", opened.getException());
                            return;
                        }
                        SnapshotsClient.DataOrConflict<Snapshot> result = opened.getResult();
                        if (result.isConflict()) { call.reject("conflict"); return; }
                        work.with(client, result.getData());
                    } catch (Exception error) {
                        call.reject(error.getMessage(), error);
                    }
                });
        });
    }

    private static void settle(PluginCall call, Task<?> task) {
        task.addOnCompleteListener(done -> {
            if (done.isSuccessful()) call.resolve(); else call.reject("save failed", done.getException());
        });
    }

    @PluginMethod
    public void get(PluginCall call) {
        open(call, false, (client, snapshot) -> {
            JSObject answer = new JSObject();
            String value = null;
            if (snapshot != null) {
                byte[] bytes = snapshot.getSnapshotContents().readFully();
                if (bytes != null && bytes.length > 0) value = new String(bytes, StandardCharsets.UTF_8);
                client.discardAndClose(snapshot);
            }
            answer.put("value", value == null ? JSObject.NULL : value);
            call.resolve(answer);
        });
    }

    @PluginMethod
    public void set(PluginCall call) {
        String value = call.getString("value");
        if (value == null) { call.reject("value is required"); return; }
        byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
        // Play Games allows three megabytes for one saved game.
        if (bytes.length > 2_500_000) { call.reject("too large"); return; }
        open(call, true, (client, snapshot) -> {
            snapshot.getSnapshotContents().writeBytes(bytes);
            SnapshotMetadataChange change = new SnapshotMetadataChange.Builder().setDescription("MetroShift").build();
            settle(call, client.commitAndClose(snapshot, change));
        });
    }

    @PluginMethod
    public void remove(PluginCall call) {
        open(call, false, (client, snapshot) -> {
            if (snapshot == null) { call.resolve(); return; }
            settle(call, client.delete(snapshot.getMetadata()));
        });
    }
}
