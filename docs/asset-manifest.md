# 素材と容量

[GitHub Pages](https://aya-nyanko.github.io/azurea-resort-hybrid/) · [ソースリポジトリ](https://github.com/Aya-nyanko/azurea-resort-hybrid)

対象は2026年12月14〜15日 JSTに確認したローカル版。配信対象は dist/ の199ファイル、計 **23,352,886 B**。圧縮転送前のファイル長。1 MB = 1,000,000 B。

|ファイル|数|バイト|由来と用途|
|---|---:|---:|---|
|img/sequences/suite/frame-0001〜0120.webp|120|12,110,392|Aの客室〜プール、1280×720|
|img/sequences/ocean/frame-0001〜0072.webp|72|10,602,958|Aの海上〜ホテル、1280×720|
|img/suite-master-v3.webp|1|344,306|Aの冒頭用1670×941。失敗時の代替にも使用|
|img/horizon.svg|1|410|Aの紋章|
|img/flow.webp|1|266,538|今回計算した1536×1152の移動量。可逆、見せる写真ではない|
|index.html、css/style.css、js/main.js、js/lagoon.js|4|28,282|構成、操作、描画|

既存193点のWebPと紋章をAの website/img から選別し無変換でコピー。192連番は両ディレクトリを比較して一致。外部への送信なし。マスターPNGと動画は既存プロジェクトに残し、ここには保存していない。原本2作品は作業前後でGit管理データを除く394ファイルのSHA-256を照合した。

## マスター画像の確認

Aの masters/ 内の指定PNG 9点を読み込み、縮小して並べて目視した。客室v3は1670×941、ほか8点は1672×941。

- suite-master-v3.png を基準に採用。アイボリーの掛け布、弧を描く天井、左手の花と花瓶、石の反射、青空への開口。
- suite-window.png、suite-terrace.png、suite-infinity-pool.png は窓、屋外のソファ、手すり、プール縁の確認用。
- suite-pool-edge-v2.png と ocean-aerial-transition.png は海岸線と目線の比較用。屋外家具とガラスの有無が異なるため中間の実コマには使っていない。
- architecture-master-day.png、architecture-master-sunset.png、architecture-master-night.png は曲線のバルコニー、植栽、光の比較用。今回の配信は昼の連番まで。

## 動画とフレーム数の判断

Aの videos/01-suite-to-pool-test.mp4 と 02-ocean-to-resort-test.mp4 をChromeで先頭・途中・末尾まで確認。AVFoundationで映像トラックの24fps、10秒と6秒を確認。Aの台帳では無音コピーから0起算2コマおき、最後は239・143を採用。今回は動画を再生成・再抽出していない。

- 192点は22,713,350 B。仮に同じ平均サイズで384点にすると連番約45.43MB、残りを同じとした単純合算で約46.07MB。実際には補間データも作り直しになる。実測ではない。
- RGBA8を全展開する仮定なら約675→1,350MiB。枚数上限を維持すれば保持分は同程度だが、同じ秒数の先読みには約2倍のデコードが必要。動き補正で連続入力時の更新が得られ、24fps化でも元の二重像やショット間の空白は消えないと判断した。

## 利用範囲

既存の素材台帳ではマスターはChatGPT生成、連番はGoogle Flow生成映像由来。Bの臨界減衰、距離式、水面計算と乱数生成を移植・調整。Three.js、GSAP、ScrollTrigger、Poly Havenの素材は新規配信物に含めていない。既存版のライセンス表示は原本に保持。MANTAのコード・画像・動画は同梱していない。今回の公開対象は選別済みの配信素材とコード。プロジェクト全体を対象とする再利用ライセンスは設定していない。
