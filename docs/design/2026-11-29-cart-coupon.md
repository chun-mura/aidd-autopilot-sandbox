---
status: draft
---

# カートへのクーポン適用

規模: 単一モジュール (`src/cart.js`) への機能追加のため要約形式。

## 1. 背景と目的

`Cart` は現在 `subtotal()` のみを計算し、`total()` は常に小計と同値を返す。キャンペーンでクーポン割引を使えるよう、`Cart` にクーポンの適用・解除・割引計算を追加する (issue #9)。

## 2. スコープ / やらないこと

- やる: 定率/定額クーポンの1枚適用、最低購入金額、有効期限、解除、端数切り捨て、合計の0円下限、適用後に条件を満たさなくなった場合の無効化。
- やらない: クーポンの永続化・コード体系・複数枚併用・按分計算・UIやAPI層。これらは本issueの範囲外 (YAGNI)。
- やらない: 日付比較のためのタイムゾーン対応。`Date`/`YYYY-MM-DD` のローカル日付比較のみとし、国際化は対象外。

## 3. 構成と責務

- `src/cart.js` の `Cart` クラスに以下を追加する (新規ファイルは作らない。既存の単一ファイル構成に合わせる):
  - `#coupon` プライベートフィールド: 適用中のクーポン1件 (またはなし) を保持する。
  - `applyCoupon(coupon)`: クーポンの形状を検証し、`#coupon` を置き換える (既存があれば上書き)。
  - `removeCoupon()`: `#coupon` を `undefined` に戻す。
  - `coupon()`: 適用中のクーポンのコピーを返す (`lines()` と同様の読み取り専用ゲッター)。未適用なら `undefined`。
  - `total(options)`: 小計から有効なクーポンの割引を引いた額を返す。クーポンが無効 (最低購入金額未達・期限切れ) なら割引を反映しない。
- クーポンはクラスを持たずプレーンオブジェクトとして表現する (`{ type, value, minSubtotal, expiresOn }`)。`Cart` 外部に新しい型を公開しない。

## 4. インターフェース

```js
cart.applyCoupon({
  type: "percentage",      // "percentage" | "fixed"
  value: 10,                // percentage: 1-100 の整数(%)。fixed: 正の整数(円)
  minSubtotal: 0,            // 省略可。既定 0。小計がこれ未満なら適用不可
  expiresOn: "2026-12-31",   // 省略可。YYYY-MM-DD。当日まで有効
});

cart.coupon();        // => 適用中のクーポンのコピー。未適用は undefined
cart.removeCoupon();  // => 適用中のクーポンを外す。未適用時は no-op

cart.total();                       // => 割引後の合計 (現在時刻で有効期限判定)
cart.total({ now: new Date(...) }); // => テスト等で判定基準日時を注入する場合に使用。省略時は new Date()
```

- `applyCoupon` の入力検証は `addItem` に倣い `TypeError`/`RangeError` を投げる (不正な `type`、`value` の範囲外、不正な日付文字列など)。
- `total()` のシグネチャは `options` 引数を追加するが省略可能であり、既存の `total()` (引数なし) の戻り値は変わらない (受け入れ条件を満たす)。
- `subtotal()`, `addItem()`, `removeItem()`, `lines()` は変更しない。

## 5. データフロー

- 状態の持ち主は `Cart` インスタンスの `#coupon` のみ。小計は既存の `#lines` から都度計算されるため、クーポンの金額を二重に保持しない (割引額は `total()` 呼び出し時に毎回算出)。
- 有効性判定 (`minSubtotal`, `expiresOn`) は適用時ではなく `total()` 呼び出し時に行う。これにより、適用後に商品を削除して小計が最低購入金額を下回った場合や、呼び出し時点で期限切れになった場合に、保存済みクーポンの値を変更せず割引を無効化できる (`removeCoupon()` するまで `coupon()` は値を返し続ける)。
- 永続化・並行アクセスは対象外 (単一プロセス内のインメモリ状態、既存の `#lines` と同じ扱い)。

### 割引計算 (`total()` 内)

1. `subtotal = this.subtotal()`
2. クーポン未適用、または `subtotal < minSubtotal`、または `expiresOn` が `now` より前の日付なら、`discount = 0`
3. それ以外:
   - 定率: `discount = Math.floor(subtotal * value / 100)`
   - 定額: `discount = Math.min(value, subtotal)` (端数は発生しないが、0円未満防止のため上限を小計にクランプしてから後段の `Math.max` と整合させる)
4. `total = Math.max(0, subtotal - discount)`

端数切り捨ては `Math.floor` (定率のみ発生。定額は整数入力のため端数なし)。合計の0円下限は `Math.max(0, ...)` で保証する。

## 6. エラー処理

- `applyCoupon` 入力不正: 即座に `TypeError`/`RangeError` を投げ、`#coupon` を変更しない (silent failure を避ける)。
  - `type` が `"percentage"`/`"fixed"` 以外 → `TypeError`
  - `value` が整数でない、`percentage` で 1-100 範囲外、`fixed` で正の整数でない → `RangeError`
  - `minSubtotal` が非負整数でない (指定時) → `RangeError`
  - `expiresOn` が `YYYY-MM-DD` としてパースできない (指定時) → `TypeError`
- `removeCoupon()` は未適用時も例外を投げず no-op (`removeItem` の既存方針と統一)。
- `total()` はクーポンが無効化された場合も例外を投げず、割引なしの金額を返す (仕様どおり)。

## 7. 運用

- 追加のデプロイ・監視・ロールバック考慮は不要 (ライブラリ内のロジック変更のみ、外部依存や永続化なし)。
- `npm test` の既存テストが通ることを回帰確認として使う。
