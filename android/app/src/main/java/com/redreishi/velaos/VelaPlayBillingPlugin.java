package com.redreishi.velaos;

import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClient.BillingResponseCode;
import com.android.billingclient.api.BillingClient.ProductType;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONException;

/**
 * Google Play Billing 8 bridge for VelaOS subscriptions.
 * Mirrors VelaStoreKit on iOS. Purchases are acknowledged immediately to prevent auto-refund.
 */
@CapacitorPlugin(name = "VelaPlayBilling")
public class VelaPlayBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String, ProductDetails> details = new HashMap<>();
    private final List<Runnable> onReady = new ArrayList<>();
    private final List<PluginCall> waiting = new ArrayList<>();
    private BillingClient client;
    private boolean connecting;
    private PluginCall pendingPurchase;
    private String pendingProductId;

    @Override
    public void load() {
        client = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
    }

    @Override
    protected void handleOnDestroy() {
        if (client != null) client.endConnection();
    }

    private void whenReady(PluginCall call, Runnable task) {
        main.post(() -> {
            if (client.isReady()) {
                task.run();
                return;
            }
            onReady.add(task);
            waiting.add(call);
            if (connecting) return;
            connecting = true;
            client.startConnection(new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(BillingResult result) {
                    main.post(() -> {
                        connecting = false;
                        List<Runnable> tasks = new ArrayList<>(onReady);
                        List<PluginCall> calls = new ArrayList<>(waiting);
                        onReady.clear();
                        waiting.clear();
                        if (result.getResponseCode() == BillingResponseCode.OK) {
                            for (Runnable r : tasks) r.run();
                        } else {
                            for (PluginCall c : calls) c.reject(message(result), "billing_unavailable");
                        }
                    });
                }

                @Override
                public void onBillingServiceDisconnected() {
                    main.post(() -> connecting = false);
                }
            });
        });
    }

    private static String message(BillingResult r) {
        String m = r.getDebugMessage();
        return "Google Play billing error " + r.getResponseCode() + (m == null || m.isEmpty() ? "" : ": " + m);
    }

    private static ProductDetails.SubscriptionOfferDetails basePlan(ProductDetails pd) {
        List<ProductDetails.SubscriptionOfferDetails> offers = pd.getSubscriptionOfferDetails();
        if (offers == null || offers.isEmpty()) return null;
        for (ProductDetails.SubscriptionOfferDetails o : offers) {
            if (o.getOfferId() == null) return o;
        }
        return offers.get(0);
    }

    private static ProductDetails.SubscriptionOfferDetails bestOffer(ProductDetails pd) {
        List<ProductDetails.SubscriptionOfferDetails> offers = pd.getSubscriptionOfferDetails();
        if (offers == null || offers.isEmpty()) return null;
        for (ProductDetails.SubscriptionOfferDetails o : offers) {
            if (o.getOfferId() != null) return o;
        }
        return offers.get(0);
    }

    private interface DetailsCallback {
        void done(BillingResult result, List<ProductDetails> list);
    }

    private void queryDetails(List<String> ids, DetailsCallback cb) {
        List<QueryProductDetailsParams.Product> products = new ArrayList<>();
        for (String id : ids) {
            products.add(QueryProductDetailsParams.Product.newBuilder()
                .setProductId(id)
                .setProductType(ProductType.SUBS)
                .build());
        }
        client.queryProductDetailsAsync(
            QueryProductDetailsParams.newBuilder().setProductList(products).build(),
            (result, res) -> main.post(() -> {
                List<ProductDetails> list = res == null ? Collections.emptyList() : res.getProductDetailsList();
                for (ProductDetails pd : list) details.put(pd.getProductId(), pd);
                cb.done(result, list);
            })
        );
    }

    @PluginMethod
    public void getProducts(PluginCall call) {
        List<String> ids;
        try {
            JSArray arr = call.getArray("productIds", new JSArray());
            ids = arr.toList();
        } catch (JSONException e) {
            call.reject("Invalid productIds", "bad_request");
            return;
        }
        if (ids.isEmpty()) {
            call.resolve(new JSObject().put("products", new JSArray()));
            return;
        }
        final List<String> wanted = ids;
        whenReady(call, () -> queryDetails(wanted, (result, list) -> {
            if (result.getResponseCode() != BillingResponseCode.OK) {
                call.reject(message(result), "products_failed");
                return;
            }
            JSArray out = new JSArray();
            for (ProductDetails pd : list) {
                ProductDetails.SubscriptionOfferDetails base = basePlan(pd);
                if (base == null) continue;
                List<ProductDetails.PricingPhase> phases = base.getPricingPhases().getPricingPhaseList();
                ProductDetails.PricingPhase recurring = phases.get(phases.size() - 1);
                JSObject p = new JSObject();
                p.put("id", pd.getProductId());
                p.put("displayName", pd.getName());
                p.put("description", pd.getDescription());
                p.put("displayPrice", recurring.getFormattedPrice());
                out.put(p);
            }
            call.resolve(new JSObject().put("products", out));
        }));
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String id = call.getString("productId");
        if (id == null || id.isEmpty()) {
            call.reject("Missing productId", "bad_request");
            return;
        }
        whenReady(call, () -> {
            ProductDetails cached = details.get(id);
            if (cached != null) {
                launch(call, cached);
                return;
            }
            queryDetails(Collections.singletonList(id), (result, list) -> {
                ProductDetails pd = details.get(id);
                if (pd == null) call.reject("Subscription product not found in Google Play: " + id, "not_found");
                else launch(call, pd);
            });
        });
    }

    private void launch(PluginCall call, ProductDetails pd) {
        ProductDetails.SubscriptionOfferDetails offer = bestOffer(pd);
        if (offer == null || getActivity() == null) {
            call.reject("Subscription offer not available", "not_found");
            return;
        }
        if (pendingPurchase != null) {
            call.reject("A purchase is already in progress", "busy");
            return;
        }
        BillingFlowParams params = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(Collections.singletonList(
                BillingFlowParams.ProductDetailsParams.newBuilder()
                    .setProductDetails(pd)
                    .setOfferToken(offer.getOfferToken())
                    .build()))
            .build();
        pendingPurchase = call;
        pendingProductId = pd.getProductId();
        BillingResult result = client.launchBillingFlow(getActivity(), params);
        if (result.getResponseCode() != BillingResponseCode.OK) {
            pendingPurchase = null;
            pendingProductId = null;
            if (result.getResponseCode() == BillingResponseCode.ITEM_ALREADY_OWNED) {
                call.resolve(new JSObject().put("status", "purchased").put("productId", pd.getProductId()));
            } else {
                call.reject(message(result), "purchase_failed");
            }
        }
    }

    @Override
    public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        main.post(() -> {
            PluginCall call = pendingPurchase;
            String requestedId = pendingProductId;
            pendingPurchase = null;
            pendingProductId = null;

            int code = result.getResponseCode();
            Purchase matched = null;
            boolean pending = false;

            if (code == BillingResponseCode.OK && purchases != null) {
                for (Purchase p : purchases) {
                    if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        acknowledge(p);
                        if (matched == null || (requestedId != null && p.getProducts().contains(requestedId))) {
                            matched = p;
                        }
                    } else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                        pending = true;
                    }
                }
            }

            if (call == null) return;
            if (matched != null) {
                String pid = requestedId != null && matched.getProducts().contains(requestedId)
                    ? requestedId
                    : (matched.getProducts().isEmpty() ? "" : matched.getProducts().get(0));
                JSObject out = new JSObject();
                out.put("status", "purchased");
                out.put("productId", pid);
                out.put("orderId", matched.getOrderId() != null ? matched.getOrderId() : matched.getPurchaseToken());
                out.put("purchaseToken", matched.getPurchaseToken());
                call.resolve(out);
            } else if (code == BillingResponseCode.ITEM_ALREADY_OWNED) {
                call.resolve(new JSObject().put("status", "purchased").put("productId", requestedId != null ? requestedId : ""));
            } else if (pending) {
                call.resolve(new JSObject().put("status", "pending"));
            } else if (code == BillingResponseCode.USER_CANCELED || code == BillingResponseCode.OK) {
                call.resolve(new JSObject().put("status", "cancelled"));
            } else {
                call.reject(message(result), "purchase_failed");
            }
        });
    }

    private void acknowledge(Purchase p) {
        if (p.isAcknowledged()) return;
        client.acknowledgePurchase(
            AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(),
            r -> { }
        );
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) {
        whenReady(call, () -> client.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder().setProductType(ProductType.SUBS).build(),
            (result, list) -> main.post(() -> {
                if (result.getResponseCode() != BillingResponseCode.OK) {
                    call.reject(message(result), "restore_failed");
                    return;
                }
                JSArray out = new JSArray();
                for (Purchase p : list) {
                    if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED || p.isSuspended()) continue;
                    acknowledge(p);
                    for (String pid : p.getProducts()) {
                        JSObject item = new JSObject();
                        item.put("productId", pid);
                        item.put("orderId", p.getOrderId() != null ? p.getOrderId() : p.getPurchaseToken());
                        item.put("purchaseToken", p.getPurchaseToken());
                        item.put("autoRenewing", p.isAutoRenewing());
                        out.put(item);
                    }
                }
                call.resolve(new JSObject().put("purchases", out));
            })
        ));
    }

    @PluginMethod
    public void manageSubscriptions(PluginCall call) {
        String id = call.getString("productId");
        String url = "https://play.google.com/store/account/subscriptions";
        if (id != null && !id.isEmpty()) {
            url += "?sku=" + Uri.encode(id) + "&package=" + Uri.encode(getContext().getPackageName());
        }
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open Google Play subscriptions", "manage_failed");
        }
    }
}
