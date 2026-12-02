// bio はプロフィール。長文はテンプレートリテラルで改行を記述できます。
// 確定した情報をここに追加します。表示順は配列の順序です。
// sound は確認済みのローカル音源への相対パス。出典・ライセンスは assets/sounds/README.md に記録。
// peakGain is unity unless the source exceeds 0 dBTP at unity (MONKEY and MOUSE).
export const artists = [
  { id: 'monkey', peakGain: .95, image: 'assets/artists/monkey.webp', sound: 'assets/sounds/サル鳴き声.wav', symbol: 'MONKEY', name: '音猿', color: '#ffe052', bio: `ダンサー、グラフィティアーティスト（自称：スプレー落書き屋）を経て、なぜかDJの世界へ。
表現する手段は変われど、いまなおストリートカルチャーのルーツを大切に心を燃やす。

ダンサーとして踊ってきたメインジャンルはHOUSE。
しかしDJとして操る音楽はBREAK BEATS。本人の経歴もなかなかの変則ビートである。

ダンサーとしてフロアに立ってきたからこそ、
DJがかけたい音楽とダンサーが欲しがる音楽は、必ずしも一致する訳ではないことを彼は知っている。

踊る側には欲しい音があり、聴く側には飽きさせない展開がある。
分かっているつもりでも、いざDJブースに立つと計り知れない世界がそこにはある。

目指すは、自分の好きな音だけを押し付けるDJプレイではなく、
画面の向こうの空気を感じ取り、無意識に身体が動き出すような音を届けるDJ。
そして何より、ダンサーからも舌打ちされないDJである。

かつては自らの身体でリズムを刻み、スプレーで色を描き、今は音で空間を彩る。
表現する手段は変われど、遊び心は相変わらず。

BREAK BEATSを軸にジャンルの枠を飛び越え、
踊る人も聴く人も、自由に音楽を楽しめる空間を追求する。

猿も木から落ちるというが、音猿が鳴らすフロアのテンションだけは落とさない。
音楽に正解はなくとも、楽しむことに間違いはない。

そんな信念を胸に、今日も音を鳴らす！` },
  { id: 'mouse', peakGain: .94, image: 'assets/artists/mouse.webp', sound: 'assets/sounds/ネズミ鳴き声.wav', symbol: 'MOUSE', name: 'Jerry', color: '#77baff', bio: `国内で数多のクラブ現場を経験し、現在は海外を中心に活動するオールジャンルDJ。

ジャンルという概念に縛られることなく、多彩な音楽を自由自在に操る🗽
音楽に境界線を引くことなど、彼の流儀には存在しない。

「All in Music, Play the World」をモットーに掲げ、追求するは、
まるでテーマパークを訪れたかのようなワクワク感と、全身を震わせる圧倒的 "迫力の爆音"。
ジェットコースターのような予測不能の展開で、聴く者を耳から非日常の世界へと誘う音楽。

名に刻む「Tom and Jerry」のJerryのように、遊び心満載で親しみやすく、時にはいたずら心も忘れない。
チーズより音楽を好み、低音には目がない。
一方、DJブースに立てば、音質・選曲・ミックス・空間演出に徹底的にこだわる職人気質。
ふざけることにも、音楽にも、至って本気である。

国境もジャンルも軽々と飛び越え、音楽を通じて人と人をも繋ぎ、日常を非日常へと変えていく。
DJ.Jerryが生み出す音楽という名のアトラクション。

安全バーはございません。
心の準備をお済ませのうえ、予測不能な音楽の旅を最後まで存分にお楽しみあれ。
※ なお、日常への帰還は保証いたしかねます。` },
  { id: 'hippo', image: 'assets/artists/hippo.webp', sound: 'assets/sounds/カバ鳴き声.wav', symbol: 'HIPPO', name: 'ゆーC', color: '#84df7a', bio: `建設会社を営む傍ら、気の向くままにDJ配信を始める、自称「再生ボタン係」

J-POP、懐かしのアニソン、HIP HOP、REGGAE、J-ROCKなど、幅広い音楽を好む。
得意ジャンルを聞かれても、本人ですらよく分かっていないらしい...。

そんな彼が音楽を通じて求めるものは、至ってシンプル。

「イエーイ✌️！」「気持ちいい！！」「オモロ！！」「懐かしー！！」
そんな瞬間を、みんなと一緒に楽しむこと。

音楽は何かに縛られるものではなく、自由に、楽しく、幅広く楽しむもの。
ジャンルや世代の垣根を越え、誰もが自然と笑顔になれる空間を目指している。

普段は建設会社を生業にする彼だが、音楽の世界ではジャンルの壁を建てるつもりはないらしい。
いつか胸を張ってDJと呼ばれるその日まで、初心と遊び心を忘れず。
今日もまた再生ボタンを押し続ける。

既存のジャンルに分類されることはなく、
目指すは「彼のジャンル：ゆーC」。そう表現されるような唯一無二のスタイル。

主ジャンル不明。楽しむ気持ちは明確。

それこそが、ゆーCというスタイルである。` },
  { id: 'shiba', image: 'assets/artists/shiba.webp', sound: 'assets/sounds/イヌ鳴き声.wav', symbol: 'DOG', name: 'Naoya', color: '#bd9aff', bio: 'DOG（柴犬）をシンボルとするANIMALSのDJ。' },
  { id: 'cat', image: 'assets/artists/cat.webp', sound: 'assets/sounds/ネコ鳴き声.wav', symbol: 'CAT', name: 'Tiffany', color: '#ff91ce', bio: `子育てもそろそろ卒業。
少しは落ち着くかと思いきや、今度はDJの世界に夢中。第二の青春が幕開けか。

PROGRESSIVE HOUSEやBIG ROOMをこよなく愛し、近頃はBREAK BEATSやHIPHOPにも手を伸ばす。
好きな音楽は増える一方、音楽に関しては、どうも欲張りらしい。

DJとして大切にしているのは、選曲と曲が織りなすストーリー。
ただ盛り上げるだけではなく、聴く人の心まで動かすようなMIXを追求し続ける。
人生、それなりに山あり谷あり。
笑い話にできることも、まだ笑い話にはできないことも、今となってはすべてが人生とMIXのエッセンス。

そんな人生経験のスパイスを隠し味に、大胆さと繊細さ、ちょっとした色気と遊び心を織り交ぜた、
味わい深い大人のMIXを目指す。

年齢相応の落ち着きも悪くない。
もっとも、好きな音が鳴り始めれば、大人の余裕はどこへやら。

まさに、精神年齢とBPMは反比例。
好奇心は旺盛、フットワークは軽め、低音は重め。

人生楽しんだもの勝ち。
LIVE YOUR DREAM💋` },
  { id: 'tanuki', image: 'assets/artists/tanuki.webp', sound: 'assets/sounds/タヌキ鳴き声.wav', symbol: 'RACCOON DOG', name: 'KAzoo', color: '#ff777c', bio: 'RACCOON DOG（タヌキ）をシンボルとするANIMALSのDJ。' },
  { id: 'deer', image: 'assets/artists/deer.webp', sound: 'assets/sounds/シカ鳴き声.wav', symbol: 'DEER', name: '裕山', color: '#ffad60', bio: 'DEERをシンボルとするANIMALSのDJ。' },
];
// events / news の各項目は { title, date, description, url }。url は任意。
export const events = [];
export const news = [];
export const gallery = [
  { src: 'assets/hero.webp', alt: '黄緑色のレーザーを浴びる黒い動物の造形', caption: 'ANIMALS キービジュアル' },
];
// 正式URLを確認したら url を入力します。SNSも同じ形式で追加できます。
export const links = [
  { title: 'アイコンリング' },
  { title: 'プレイグラウンド' },
];
