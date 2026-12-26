import Foundation
import Capacitor
import StoreKit

@available(iOS 15.0, *)
@objc(VelaStoreKitPlugin)
public class VelaStoreKitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VelaStoreKitPlugin"
    public let jsName = "VelaStoreKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restorePurchases", returnType: CAPPluginReturnPromise)
    ]

    @objc func getProducts(_ call: CAPPluginCall) {
        let ids = call.getArray("productIds", String.self) ?? []
        Task {
            do {
                let products = try await Product.products(for: ids)
                let mapped = products.map { p in
                    [
                        "id": p.id,
                        "displayName": p.displayName,
                        "description": p.description,
                        "displayPrice": p.displayPrice
                    ]
                }
                call.resolve(["products": mapped])
            } catch {
                call.reject("Failed to load App Store products: \(error.localizedDescription)")
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"), !productId.isEmpty else {
            call.reject("Missing productId")
            return
        }
        Task {
            do {
                let products = try await Product.products(for: [productId])
                guard let product = products.first else {
                    call.reject("Product \(productId) not found in App Store Connect")
                    return
                }
                let result = try await product.purchase()
                switch result {
                case .success(let verification):
                    switch verification {
                    case .verified(let transaction):
                        await transaction.finish()
                        let env: String
                        if #available(iOS 16.0, *) {
                            switch transaction.environment {
                            case .production: env = "Production"
                            case .xcode: env = "Xcode"
                            default: env = "Sandbox"
                            }
                        } else {
                            env = "Sandbox"
                        }
                        call.resolve([
                            "status": "purchased",
                            "productId": transaction.productID,
                            "transactionId": String(transaction.id),
                            "originalTransactionId": String(transaction.originalID),
                            "environment": env
                        ])
                    case .unverified(_, let error):
                        call.reject("App Store transaction verification failed: \(error.localizedDescription)")
                    }
                case .pending:
                    call.resolve(["status": "pending", "productId": productId])
                case .userCancelled:
                    call.resolve(["status": "cancelled", "productId": productId])
                @unknown default:
                    call.resolve(["status": "cancelled", "productId": productId])
                }
            } catch {
                call.reject("Purchase failed: \(error.localizedDescription)")
            }
        }
    }

    @objc func restorePurchases(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                var items: [[String: String]] = []
                for await entitlement in Transaction.currentEntitlements {
                    if case .verified(let tx) = entitlement {
                        let env: String
                        if #available(iOS 16.0, *) {
                            switch tx.environment {
                            case .production: env = "Production"
                            case .xcode: env = "Xcode"
                            default: env = "Sandbox"
                            }
                        } else {
                            env = "Sandbox"
                        }
                        items.append([
                            "productId": tx.productID,
                            "transactionId": String(tx.id),
                            "originalTransactionId": String(tx.originalID),
                            "environment": env
                        ])
                    }
                }
                call.resolve(["transactions": items])
            } catch {
                call.reject("Restore failed: \(error.localizedDescription)")
            }
        }
    }
}

public class VelaBridgeViewController: CAPBridgeViewController {
    public override func capacitorDidLoad() {
        if #available(iOS 15.0, *) {
            bridge?.registerPluginInstance(VelaStoreKitPlugin())
        }
    }
}
