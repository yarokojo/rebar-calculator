echo "=== 1. Public key in src/pro/proEntitlement.js ==="
grep -n "ENTITLEMENT_PUBLIC_KEY_HEX" src/pro/proEntitlement.js

echo "=== 2. Load & verify lines in src/pro/RebarProContext.js ==="
sed -n '26,68p' src/pro/RebarProContext.js

echo "=== 3. usePro vs useRebarPro usage ==="
grep -rn "usePro\|useRebarPro\|setProStatus" src/
