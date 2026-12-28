import Capacitor
import Foundation

/// Keeps small saved-game strings in the player's iCloud key-value store, so "My trips"
/// follows them to a new iPhone or iPad and survives a reinstall. Without an iCloud account
/// the store still works on the device and nothing leaves it.
@objc(CloudSavePlugin)
public class CloudSavePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CloudSavePlugin"
    public let jsName = "CloudSave"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise)
    ]
    private let store = NSUbiquitousKeyValueStore.default

    @objc func get(_ call: CAPPluginCall) {
        guard let key = call.getString("key") else { return call.reject("key is required") }
        // Ask iCloud for anything newer before answering.
        store.synchronize()
        call.resolve(["value": store.string(forKey: key) ?? NSNull()])
    }

    @objc func set(_ call: CAPPluginCall) {
        guard let key = call.getString("key"), let value = call.getString("value") else {
            return call.reject("key and value are required")
        }
        // iCloud allows one megabyte for the whole store.
        guard value.utf8.count < 900_000 else { return call.reject("too large") }
        store.set(value, forKey: key)
        store.synchronize()
        call.resolve()
    }

    @objc func remove(_ call: CAPPluginCall) {
        guard let key = call.getString("key") else { return call.reject("key is required") }
        store.removeObject(forKey: key)
        store.synchronize()
        call.resolve()
    }
}

/// The app's web view, with the plugins that live in the app itself.
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(CloudSavePlugin())
    }
}
