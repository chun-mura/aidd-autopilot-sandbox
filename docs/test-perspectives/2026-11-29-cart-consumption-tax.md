# テスト観点: Cart 消費税計算 (issue #12)

対象: `src/cart.js` (`addItem` の `taxCategory`, `taxBreakdown()`, `totalWithTax()`)
diff: `git diff aidd-base...HEAD`

## 1. 正常系

- 軽減税率(8%)・標準税率(10%)が混在するカートで `taxBreakdown()` / `totalWithTax()` が正しく計算される — **カバー済み** (`taxBreakdown groups pre-tax subtotals by rate and truncates tax to the yen`, `totalWithTax sums tax-inclusive totals across rates, rounded per rate`)
- `total()` が `taxCategory` の指定に関わらず税抜きのまま — **カバー済み** (`total() stays tax-exclusive regardless of taxCategory`)
- **[must]** 同一税区分の明細が複数ある場合、明細ごとではなく税区分の税抜き合計に対して1回だけ消費税を計算すること。既存テストは税区分ごとに明細1件のみで、明細ごと丸め(誤実装)でも結果が偶然一致してしまう入力しか使っていない。issue回答で明示された「明細ごとには丸めない」という要件そのものを検証する観点。

## 2. 境界値

- 空カートで `taxBreakdown()` が `[]`、`totalWithTax()` が `0` — **カバー済み** (`an empty cart has no tax breakdown and zero tax-inclusive total`)
- **[should]** (BVA) 税抜き合計が割り切れて端数が発生しない代表値 (例: 標準税率で合計1000円→消費税ちょうど100円) のケース
- **[should]** (BVA) 高額な税抜き合計 (例: 千万円単位) でも `Math.floor(subtotal * rate)` の浮動小数点演算で丸め結果がずれないことをピン留めする。実測では 2000万円まで標準/軽減税率ともにズレは再現しなかったが、将来の実装変更に対する回帰防止として有効
- **[could]** 単価0円 (無料アイテム) を同一税区分の他の明細と混在させた場合の計算

## 3. 異常系

- 未知の `taxCategory` 文字列を渡すと `RangeError` — **カバー済み** (`addItem rejects an unknown taxCategory`)
- **[must]** `taxCategory` に `"__proto__"` / `"constructor"` / `"toString"` のようなオブジェクトのプロトタイプ由来のプロパティ名を渡しても `RangeError` になること。実装は `Object.hasOwn(TAX_RATES, taxCategory)` でプロトタイプ汚染を回避しているため、この観点はその安全策が効いていることを固定し、将来 `in` 演算子やブラケットアクセスへの変更で壊れた場合に検知する回帰ガード
- **[should]** `taxCategory` に文字列以外の型 (数値・`null`・真偽値) を渡した場合も `RangeError` になること

## 4. 状態遷移

- 既存SKUに異なる `taxCategory` を指定すると拒否される — **カバー済み** (`adding an existing SKU with a different taxCategory is rejected`)
- **[must]** ある税区分の明細を `removeItem` で全て削除した後、`taxBreakdown()` / `totalWithTax()` からその税区分が除外されて再計算されること。既存の `removeItem` 機能と今回追加した税計算機能の組み合わせが未検証
- **[could]** `taxBreakdown()` を同じ状態のカートに対して複数回呼んでも結果が変わらない (副作用がない)

## 5. 回帰

- `lines()` に `taxCategory` フィールドが追加されても `total()`/`subtotal()` の挙動に影響しない — **カバー済み** (`total() stays tax-exclusive regardless of taxCategory` ほか)
- **[could]** `lines()` の返り値 (コピー配列) を呼び出し側が変更してもカート内部状態に影響しないこと (フィールド追加に伴う既存の防御的コピー挙動の再確認)

## 6. フレームワーク結合

該当なし。`Cart` はフレームワーク非依存のプレーンな JS クラスで、ORM・基底クラスのオーバーライドや暗黙の呼び出し経路は存在しない。

## 7. セキュリティ

該当なし。本変更は外部入力・認証認可・秘密情報・公開エンドポイントのいずれにも関与しない。

---

負荷・性能テストはスコープ外。必要であれば別途計画する。
