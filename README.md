# AZURÉA — Hybrid Experience

**Beyond the Horizon.** 架空のドバイのプライベートリゾートを客室から海岸までたどる、スクロール連動の技術検証作品です。Cinematic版の映像の質感に、リアルタイム3D版のスクロール慣性と、水面・雲の動きを組み合わせました。

- [Hybrid Experience](https://aya-nyanko.github.io/azurea-resort-hybrid/)
- [Cinematic Experience](https://aya-nyanko.github.io/azurea-resort-cinematic/)
- [Real-time 3D Experiment](https://aya-nyanko.github.io/azurea-resort-3d/)

スクロールで前後へ移動し、右下のマーカーで4シーンを選べます。右上のボタンで波と雲を停止できます。

## 使用技術

静的HTML、CSS、JavaScript、WebGL 2、GLSL。既存のWebP連番192枚を再圧縮せず使用し、Apple Visionで事前に計算したオプティカルフローでコマ間を補正しています。入力の追従には臨界減衰を使い、水面と雲は別の時間軸で進みます。WebGL 2を利用できない場合はCanvas 2Dの簡易連番表示に切り替わります。詳細は[技術仕様](docs/TECHNICAL.md)をご覧ください。

## 検証と技術的な限界

**総合評価は部分達成です。** ローカルのChromeで、指定幅を含む11画面サイズと192枚の順逆移動を確認しました。480 CSS pxのホイール入力後の整定は約1.93秒です。PC・QHD・スマートフォン模擬の各計測で描画処理の呼び出し頻度は約60fpsでした。環境停止中の連続描画でも画素の変化を確認しています。条件と結果は[検証記録](docs/validation-report.md)に記載しています。

制作者の目視評価では、リアルタイム3D版の方がカメラ移動は滑らかでした。Hybrid版は既存映像の撮影経路に依存し、プールから別撮りの空撮へ移る際に視点の切り替わりが分かります。テラスには元映像に由来する残像や輪郭のずれが残ります。採用方式と比較評価は[制作記録](docs/DEVELOPMENT.md)をご覧ください。

GitHub Pages公開後も、Chromeの1440×900と390×844（スマートフォン模擬）で、初期表示、4章の切り替え、波・雲の停止を確認しました。検証中のコンソールエラーと読み込みエラーは0件です。

## ローカルでの確認

リポジトリのルートから以下を実行して、[ローカルプレビュー](http://127.0.0.1:4180/)を開きます。

```sh
python3 -m http.server 4180 --bind 127.0.0.1 --directory dist
```

GitHub PagesはGitHub Actionsで `dist/` を配信します。素材の出所と利用範囲は[素材台帳](docs/asset-manifest.md)に記載しています。リポジトリ全体に対する再利用ライセンスは設定していません。
