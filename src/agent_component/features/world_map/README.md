# WorldMap

六角柱の地形、装飾地点と経路、雲、タイトル、選択可能なマーカーを WebGPU で描画する機能です。デモの起動方法と主要ライブラリは[リポジトリの README](../../../../README.md) を参照してください。

## ファイル構成

| ファイル                                                     | 役割                                                                   |
| ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| [WorldMapView.tsx](WorldMapView.tsx)                         | Canvas、読み込み表示、選択状態などをまとめた移植先向けの入口           |
| [WorldMapView.module.css](WorldMapView.module.css)           | WorldMap のコンテナと内蔵UIのスタイル                                  |
| [WorldMapSettings.ts](WorldMapSettings.ts)                   | マスク、地形、マーカー、タイトル、雲、カメラ、入場演出、照明の既定設定 |
| [WorldMapScene.tsx](WorldMapScene.tsx)                       | Canvas 内で地形、マーカー、雲、照明とコントローラーを組み立てる        |
| [WorldMapRenderer.ts](WorldMapRenderer.ts)                   | WebGPU Renderer の作成と初期化                                         |
| [WorldMapFirstFrame.tsx](WorldMapFirstFrame.tsx)             | 準備済みのシーンを初回描画した後に完了を通知                           |
| [UseWorldMapLoading.ts](UseWorldMapLoading.ts)               | 準備工程の進捗、完了、エラーを集約                                     |
| [UseWorldMapAssets.ts](UseWorldMapAssets.ts)                 | マスクを読み込み、地形データと影テクスチャを作成                       |
| [UseWorldMapEntrance.ts](UseWorldMapEntrance.ts)             | 入場時の地形の拡大・回転アニメーション                                 |
| [UseWorldMapFocus.ts](UseWorldMapFocus.ts)                   | マーカーIDによる選択とフォーカス座標の管理                             |
| [WorldMap.tsx](WorldMap.tsx)                                 | 六角柱の地形・鏡像と、ポインターに連動する変形を描画                   |
| [WorldMapLayout.ts](WorldMapLayout.ts)                       | マスクからの六角格子配置と、凹凸の高さを計算                           |
| [WorldMapLayout.test.ts](WorldMapLayout.test.ts)             | 六角格子配置と変形のテスト                                             |
| [WorldMapLandmarks.tsx](WorldMapLandmarks.tsx)               | 装飾地点の既定アイコン、個数、経路・回転リング設定                     |
| [WorldMapRoutes.tsx](WorldMapRoutes.tsx)                     | 装飾地点、経路線、リングと地形への追従を描画                           |
| [WorldMapRouteLayout.ts](WorldMapRouteLayout.ts)             | 装飾地点の配置と、交差を避ける経路選択の計算                           |
| [WorldMapMarkers.tsx](WorldMapMarkers.tsx)                   | 選択可能なマーカー、ポインター判定、上昇、フォーカス点を管理           |
| [WorldMapMarkerPanel.tsx](WorldMapMarkerPanel.tsx)           | 説明パネルと上空タイトルを Canvas テクスチャで描画                     |
| [WorldMapMarkerPanelMotion.ts](WorldMapMarkerPanelMotion.ts) | パネルとタイトルの表示モーションおよびタイミング                       |
| [WorldMapBackButton.tsx](WorldMapBackButton.tsx)             | 地図全体に戻るボタン                                                   |
| [WorldMapCameraControls.tsx](WorldMapCameraControls.tsx)     | ドラッグ、アイドル回転、フォーカス時のズームを制御                     |
| [WorldMapCameraPath.ts](WorldMapCameraPath.ts)               | ズーム解除時の回転軌道と画面座標の基準点を計算                         |
| [WorldMapCameraPath.test.ts](WorldMapCameraPath.test.ts)     | カメラの最短回転経路と速度制限のテスト                                 |
| [VoxcelCloud.tsx](VoxcelCloud.tsx)                           | ボクセル雲の描画、水平移動とフェード                                   |
| [VoxcelCloudLayout.ts](VoxcelCloudLayout.ts)                 | 雲の形状・配置と中央での透過を計算                                     |
| [VoxcelCloudLayout.test.ts](VoxcelCloudLayout.test.ts)       | 雲の配置、形状、透過のテスト                                           |
| [README.md](README.md)                                       | この機能の構成、設定、移植手順                                         |

公開エントリは [agent_component/index.ts](../../index.ts)、既定の地図画像は [assets/WorldMap.png](../../assets/WorldMap.png)、共通イージングは [core/lib/Easing.ts](../../core/lib/Easing.ts) にあります。

## プロパティ

### WorldMapView

| プロパティ           | 説明                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `markers`            | 選択可能なマーカーの配列。省略時は `WorldMapSettings.ts` の既定値。                                  |
| `selectedMarkerId`   | 選択するマーカーのID。数値または文字列で指定し、`null` で解除。省略時は内部で管理。                  |
| `onMarkerClick`      | マーカーをクリックまたはタップしたときに、元のマーカーデータを通知。                                 |
| `onSelectionChange`  | 地図内の選択・解除をIDまたは `null` で通知。                                                         |
| `onLoadingChange`    | `isLoaded`、`loadingProgression`（0〜1）、`status`（`loading`／`loaded`／`error`）、`error` を通知。 |
| `showLoadingOverlay` | 内蔵の進捗表示を切り替える。既定は `true`。                                                          |
| `showBackButton`     | 内蔵の戻るボタンを切り替える。既定は `true`。                                                        |
| `palette`            | 地形・雲・影・背景・UIの配色を部分的に上書き。                                                       |
| `className`、`style` | 外側のコンテナのスタイル。既定サイズは幅100%、高さ `100dvh`。                                        |

マーカーデータには `id`、`name`、`color` が必須です。`description` は説明文、`panelMotion` は表示モーション（`slide` または `rectangle`）です。利用側の独自プロパティもクリック通知に含まれます。

### 個別コンポーネント

| コンポーネント           | 主なプロパティ                                                                                                                                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WorldMap`               | `mask` は必須。 `columns`、`height`、`color`、`sizeScale`、`gap` は地形の設定。 `reflection` は鏡像。 `pointerDeformation`、`heightLocked`、`focusTarget` は変形の設定。 `landmarks` は装飾地点、`landmarkEntranceReady` は登場の開始条件、`loading` は読み込み状況の報告先。 |
| `WorldMapMarkers`        | `mask` と `markers` は必須。 `columns`、`height`、`sizeScale` は地形と揃える。 `focusTarget`、`heightLocked` は上昇の設定。 `onMarkerClick` は元データ・原点・上昇後のフォーカス点、`onFocusPointsChange` はIDとフォーカス点の対応を通知。                                    |
| `WorldMapCameraControls` | `idleRotation` は自動回転、`initialRotationReady` はその開始条件。 `focusTarget` は注視点、`focusZoom` はズーム倍率、`verticalOffset` は画面内の縦方向のオフセット。                                                                                                          |
| `WorldMapTitle`          | `text` は表示文字列。 `entranceReady` は表示の開始条件、`visible` は表示状態。                                                                                                                                                                                                |
| `VoxcelCloud`            | `depth` は地図幅1に対する奥行き。 `focused`、`count`、`altitude`、`blockSize`、`speed`、`opacity`、`color` で雲の表示を調整。                                                                                                                                                 |
| `WorldMapBackButton`     | `onBack` は押下時の処理。 `hide` と `className` は表示とスタイルの設定。                                                                                                                                                                                                      |
| `WorldMapFirstFrame`     | `ready` はシーン準備完了フラグ。 `loading` は初回描画の報告先。                                                                                                                                                                                                               |

### 描画と読み込みの補足

既存の Canvas に組み込む場合は `useWorldMapLoading()` を呼び、`isLoaded`、`loadingProgression`（0〜1）、`status`、`error` を参照できます。返された `loading` にマスク準備後は `complete("map")`、WebGPU 初期化とバックエンド確認後は `complete("renderer")`、失敗時は `fail(error)` を呼びます。メインの `WorldMap` に `loading={loading}` を渡すと、地形とアイコン画像の準備が報告されます。同じ Canvas 内に `<WorldMapFirstFrame ready={canRender} loading={loading} />` を置くと、初回描画後に `isLoaded` が `true` になります。

フォーカス中に上空のタイトルを隠す場合は、`WorldMapTitle` に `visible={!focusTarget}` を渡します。

説明パネルは黒文字と透明背景で、マーカーの `id`、`name`、任意の `description` を表示します。既定の `panelMotion: "slide"` で点滅しながらスライドし、`panelMotion: "rectangle"` で白い矩形の展開後に文字が点滅して現れます。

地図中央の上空にタイトルを置くには、`src/agent_component` から `WorldMapTitle` を読み込み、地形と同じグループに `<WorldMapTitle text="SampleText" />` を配置します。`entranceReady` に地形の入場完了を返す関数を渡すと、その時点で線が伸び、右から文字が現れます。時間や方向は `src/agent_component/features/world_map/WorldMapMarkerPanelMotion.ts` の冒頭で調整できます。

装飾マーカーのアイコンを地形の入場後に表示する場合は、`WorldMap` の `landmarkEntranceReady` に入場完了時に `true` を返すコールバックを渡します。デモでは、地形の回転が終わるとアイコンが点滅しながら約750msで上から定位置へ移動します。

雲を地図の手前や奥まで広げたい場合は、`VoxcelCloud` の `depth` を地図の奥行きより大きく設定し、`count` で密度を調整できます。デモでは地図の奥行きの1.65倍に11群を配置します。

薄い立体雲を表示する場合は `src/agent_component` から `VoxcelCloud` を読み込み、地形と同じグループに `<VoxcelCloud depth={mask.height / mask.width} focused={!!focusTarget} />` を配置します。地図幅を1として、既定値は `count={7}`、`altitude={0.12}`、`blockSize={0.026}`、`speed={0.006}`（毎秒）、`opacity={0.35}`、`color="#f5fcff"` です。中央を避けて水平移動し、フォーカス中はフェードアウトします。影とポインター判定はありません。

mise.toml の Node.js と npm を使い、同じ OS 上で `npm ci`、`npm run dev` を実行します。WebGPU 対応ブラウザで localhost または HTTPS から開いてください。

## 移植

`src/agent_component/` をコピーし、React 19、React DOM 19、@react-three/fiber 9、three 0.187、lucide-react 1.94.0、および対応する型定義を導入します。ビルド環境では、同梱された PNG の URL import と CSS Modules を扱えるようにしてください。

```tsx
import { WorldMapView } from "./agent_component";

export default function App() {
  return <WorldMapView />;
}
```

マスク、地形、タイトル、オブジェクト、雲、カメラ、照明は `src/agent_component/features/world_map/WorldMapSettings.ts` で設定します。既定の装飾地点のアイコン定義は同じフォルダの `WorldMapLandmarks.tsx` にあります。

`WorldMapView` が Canvas と Renderer のライフサイクルを管理します。既定の高さはビューポート全体です。埋め込む場合は `style` または `className` でサイズを指定できます。読み込み状況を受け取る場合は `onLoadingChange` を渡します。

### 選択・ローディング・配色の連携

```tsx
<WorldMapView
  markers={markers}
  selectedMarkerId={selectedMarkerId}
  onMarkerClick={(marker) => openDialog(marker.id)}
  onSelectionChange={setSelectedMarkerId}
  onLoadingChange={setLoadingState}
  showLoadingOverlay={false}
  showBackButton={false}
  palette={{ terrain: "#adc9db", background: "#172a36" }}
/>
```

`markers` には一意な `id`、`name`、`color` を持つデータを渡します。クリック通知には `description` や利用側が追加したプロパティも含まれます。配置を維持するには配列の参照を安定させてください。

`selectedMarkerId` は省略すると内部で管理し、指定すると利用側が選択を管理します。`null` は解除です。クリックによる変更や内蔵の戻るボタンによる解除は `onSelectionChange` で通知します。外部からの選択変更はクリック通知を発火しません。読み込み前に指定したIDは準備完了後に適用します。対応するマーカーがない場合は地図全体を表示します。

`showLoadingOverlay` と `showBackButton` は既定で有効です。エラーは `onLoadingChange` と内蔵のエラー表示で確認できます。`palette` では `terrain`、`clouds`、`shadow`、`background`、`uiBackground`、`uiForeground`、`loadingBackground`、`loadingForeground` を必要な項目だけ上書きできます。

### 既存の Canvas に組み込む場合

デモの装飾地点は `src/agent_component/features/world_map/WorldMapLandmarks.tsx` で設定します。Lucide React 1.94.0 の6種類を各2〜5個配置します。各地点から同じアイコン種の近い2地点を経路候補とし、短い順に採用します。地図平面で採用済みの経路と交差または重複する候補は除外し、共通の地点を端点に持つ接続は許容します。経路はWebGPU版の `LineSegments2` で描き、縦線は `LineSegments` で描きます。リングと縦線、アイコンは六角柱の高さに追従します。地点自体はクリックを受け取りません。

各アイコン種の `route: { dashSize, gapSize }` を設定すると、経路の線分と空白の長さを調整できます。数値は地図ローカル座標の単位で、地図の幅は1です。両方が正の場合は破線になり、`route` の省略または値が0の場合は実線になります。

アイコン種に `rotatingRings: true` を設定すると、その地点を中心に円が3本表示されます。内円は10%、外円は30%欠けており、中央の破線円は内円と外円に対して逆方向に回転します。円は地形の高さに追従します。デモでは MapPin と Pin で有効です。

`rotatingRingScale` は3本の円の直径の倍率です。既定値と最小値は1です。線幅、不透明度、回転速度は倍率に反比例します。デモでは MapPin を2倍、Pin を1倍で表示するため、MapPin の線幅、不透明度、回転速度は Pin の半分です。地点間の経路は画面上で1.5pxの固定幅です。

移植先では `<WorldMap mask={mask} landmarks={landmarks} />` に `{ url: string, count: number }[]` を渡します。url は透過画像のURL、count は非負整数です。配列を安定した参照で渡すと再描画時に配置が維持されます。陸地セル数を上限に配置します。

`WorldMapMarkers` は地形と同じグループ内に置き、同じ `mask`、`columns`、`height`、`sizeScale` を渡します。各マーカーは一意の `id`、表示用の `name`、CSS色文字列の `color` を持つオブジェクトです。マスク内の異なるセルにランダム配置します。データ件数分の陸地セルが必要です。

```tsx
<WorldMapMarkers
  mask={mask}
  markers={[{ id: 111, name: "観測拠点", color: "red", region: "north" }]}
  onMarkerClick={(marker) => console.log(marker.id, marker.region)}
/>
```

PCではマーカーにカーソルを重ねると、マーカーの上にカメラを向く説明パネルが表示されます。クリックするとコールバックに元のオブジェクトが渡ります。タッチではタップで説明を切り替えます。5 CSSピクセル以上のドラッグはクリック扱いから除外します。

描画順は地形、経路線、選択マーカー、その他の任意配置オブジェクト、説明パネルです。装飾アイコンと円は経路線の上に重なります。

カメラのフォーカスは利用側から制御できます。Canvas 内の `WorldMapCameraControls` に `focusTarget={target}` でシーン内の任意の `Object3D` を渡すと、その原点を画面中央と回転中心にします。`WorldMapMarkers` の `onMarkerClick` は第2引数としてマーカーの原点を表すグループを返します。ターゲットに `null` を渡すと初期位置、回転中心、ズームへ戻ります。ズームは750msのイージング付きです。解除時の回転は最短方向へ進み、角度差が大きい場合は移動時間を延ばします。`focusZoom` は初期ズームに対する倍率で、既定値は4です。

Canvas の外に `<WorldMapBackButton hide={target === null} onBack={() => setTarget(null)} />` を配置できます。`hide` を `true` にするとボタンを非表示にできます。フォーカス解除は利用側からいつでも呼び出せます。

地形・鏡像の `WorldMap` と `WorldMapMarkers` にも同じ `focusTarget={target}` を渡すと、選択位置を中心とする凹みと盛り上がりに切り替わり、選択マーカーが持ち上がります。選択中はカーソルの位置で高さが変わらず、別の対象を選ぶと新しい位置へアニメーションします。フォーカス先を指定せず、その時点の高さを保持する場合は `heightLocked` を使います。

デモの初期表示では、地図が1.6秒かけて9%から100%に拡大し、減速しながら一周します。入場が終わるとカメラが自動回転を始め、1.2秒かけて約5°/秒まで加速します。ドラッグで停止し、操作終了から2秒後に再開します。移植先では `<WorldMapCameraControls idleRotation />` で起動から2秒後に自動回転します。初回の開始を入場と連動させる場合は、入場が完了した描画フレームで `true` を返す安定したコールバックを `initialRotationReady` に渡します。

`WorldMapMarkers` の `onMarkerClick` の第3引数は、上昇後のマーカー中心を示すグループです。上昇後の位置にズームする場合は、第3引数を `WorldMapCameraControls` の `focusTarget` に渡し、第2引数を地形・鏡像の `WorldMap` と `WorldMapMarkers` の `focusTarget` に渡します。

`WorldMap` に `pointerDeformation` を渡すと、地図上のカーソル直下が沈み、その周囲が盛り上がります。鏡像にも同じ設定を渡してください。PCではホバーで変形し、カメラのドラッグ中は元の高さに戻ります。タッチ操作ではカメラを回しながら指の位置で変形し、指を離すと元の高さに戻ります。

地図上でマウスの左ドラッグ、または指1本のドラッグをすると、地図の中心を軸に視点が回転します。俯角は水平から15〜75°で、水平には一周できます。カメラ操作を移植する場合は、`WorldMapCameraControls` を公開エントリから読み込み、同じ Canvas 内に1つ配置してください。カメラは地図の上方から原点を向くように設定します。マウスホイール、ピンチ、パンは無効です。

`src/agent_component/` をコピーします。依存は React・React DOM 19、@react-three/fiber 9、three 0.187、TypeScript 用の @types/three 0.187 です。動作確認用の構成は package-lock.json を参照してください。

低レベルのコンポーネントを組み込む場合は、利用側で Canvas、Scene、Camera、照明、Renderer とその破棄を管理します。`WorldMapRenderer.ts` のように WebGPUBackend と StandardNodeLibrary を使い、初期化とバックエンドを確認してください。

```tsx
import { WorldMap } from "./agent_component";

// React Three Fiber の Canvas 内で使用
function Terrain({ mask }: { mask: ImageData }) {
  const props = { mask, columns: 72, height: 0.019, sizeScale: 1.2, gap: 0.055 };
  return (
    <>
      <WorldMap {...props} />
      <WorldMap {...props} reflection />
    </>
  );
}
```

`sizeScale` は柱の高さと格子間隔の倍率（既定値 1）です。横分割数は columns / sizeScale を四捨五入し、最小 1 とします。`gap` は格子間隔に対する隙間の割合（0 以上 1 未満、既定値 0.015）です。`reflection` を付けた追加の地図は Y=0 の下に減衰する鏡像を描きます。デモでは透明な背景に重ねて使用します。

白地形・黒背景の画像を原寸で Canvas 2D に描き、getImageData で取得した RGBA 8bit データを渡します。赤成分と不透明度の積が 128/255 以上の位置に配置します。差し替え時は新しい ImageData を渡してください。地図は幅 1、奥行きは画像の縦横比、中心は XZ 原点、底面は Y=0 です。columns は横方向の分割数（正の整数）、height は柱の高さです。
