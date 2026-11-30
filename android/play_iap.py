"""Creates the Google Play one-time products from android/iap-catalogue.jsonl (dumped from App Store Connect: same ids, names and EUR prices as iOS).
Usage: python play_iap.py <flavor|all> [--only id] [--dry]
- price: the FRA price of iOS, converted by Play into every region (pricing:convertRegionPrices) ;
- one purchase option « achat » (legacy compatible, so the Billing Library 8 shim sees it as INAPP) ;
- the option is then ACTIVATED. Consumable vs non-consumable is decided in the app (StoreBridge), not on Play.
Needs Zack's payments profile (done 30/11)."""
import json, os, sys, decimal
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import play_api as P

HERE = os.path.dirname(os.path.abspath(__file__))
REGIONS_VERSION = "2026/01"

def money(eur):
    d = decimal.Decimal(str(eur)); units = int(d); nanos = int((d - units) * 1000000000)
    return {"currencyCode": "EUR", "units": str(units), "nanos": nanos}

def regional(s, pkg, eur):
    r = P.ok(s.post(f"{P.API}/{pkg}/pricing:convertRegionPrices", json={"price": money(eur)}))
    cfgs = [{"regionCode": code, "price": v["price"], "availability": "AVAILABLE"} for code, v in r.get("convertedRegionPrices", {}).items()]
    other = r.get("convertedOtherRegionsPrice") or {}
    return cfgs, other

def cree(s, it, dry=False):
    pkg = "com.zvisionclub." + it["game"]; pid = it["productId"]
    fr = it["loc"].get("fr-FR") or {}; en = it["loc"].get("en-US") or fr
    listings = [{"languageCode": "fr-FR", "title": (fr.get("name") or pid)[:55], "description": (fr.get("description") or fr.get("name") or pid)[:200]},
                {"languageCode": "en-US", "title": (en.get("name") or pid)[:55], "description": (en.get("description") or en.get("name") or pid)[:200]}]
    cfgs, other = regional(s, pkg, it["prixFRA"])
    opt = {"purchaseOptionId": "achat", "buyOption": {"legacyCompatible": True, "multiQuantityEnabled": False},
           "regionalPricingAndAvailabilityConfigs": cfgs}
    if other.get("eurPrice") and other.get("usdPrice"):
        opt["newRegionsConfig"] = {"eurPrice": other["eurPrice"], "usdPrice": other["usdPrice"], "availability": "AVAILABLE"}
    body = {"packageName": pkg, "productId": pid, "listings": listings, "purchaseOptions": [opt]}
    if dry: print("DRY", pid, it["prixFRA"], len(cfgs), "régions"); return
    q = f"allowMissing=true&regionsVersion.version={REGIONS_VERSION}&updateMask=listings,purchaseOptions"
    P.ok(s.patch(f"{P.API}/{pkg}/onetimeproducts/{pid}?{q}", json=body))
    act = {"requests": [{"activatePurchaseOptionRequest": {"packageName": pkg, "productId": pid, "purchaseOptionId": "achat", "latencyTolerance": "PRODUCT_UPDATE_LATENCY_TOLERANCE_LATENCY_TOLERANT"}}]}
    P.ok(s.post(f"{P.API}/{pkg}/oneTimeProducts/{pid}/purchaseOptions:batchUpdateStates", json=act))
    print("OK", pid, it["prixFRA"], "€", len(cfgs), "régions")

def main():
    a = sys.argv[1:]; quoi = a[0]; only = a[a.index("--only") + 1] if "--only" in a else None; dry = "--dry" in a
    s = P.session()
    cat = [json.loads(l) for l in open(os.path.join(HERE, "iap-catalogue.jsonl"), encoding="utf-8")]
    for it in cat:
        if quoi != "all" and it["game"] != quoi: continue
        if quoi == "all" and it["game"] == "motsmeles": continue   # Android Mots Mêlés has no store bridge yet (no consumables in games.json)
        if only and not it["productId"].endswith("." + only): continue
        try: cree(s, it, dry)
        except Exception as e: print("ERR", it["productId"], str(e)[:400])

if __name__ == "__main__":
    main()
