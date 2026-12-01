// bio は仮プロフィール。正式な紹介文が決まり次第更新する。
// 確定した情報をここに追加します。表示順は配列の順序です。
// sound は確認済みのローカル音源への相対パス。出典・ライセンスは assets/sounds/README.md に記録。
export const artists = [
  { id: 'monkey', image: 'assets/artists/monkey.webp', sound: 'assets/sounds/サル鳴き声.wav', symbol: 'MONKEY', name: '音猿', color: '#ffe052', bio: 'MONKEYをシンボルとするANIMALSのDJ。' },
  { id: 'mouse', image: 'assets/artists/mouse.webp', sound: 'assets/sounds/ネズミ鳴き声.wav', symbol: 'MOUSE', name: 'Jerry', color: '#77baff', bio: 'MOUSEをシンボルとするANIMALSのDJ。' },
  { id: 'hippo', image: 'assets/artists/hippo.webp', sound: 'assets/sounds/カバ鳴き声.wav', symbol: 'HIPPO', name: 'ゆーC', color: '#84df7a', bio: 'HIPPOをシンボルとするANIMALSのDJ。' },
  { id: 'shiba', image: 'assets/artists/shiba.webp', sound: 'assets/sounds/イヌ鳴き声.wav', symbol: 'DOG', name: 'Naoya', color: '#bd9aff', bio: 'DOG（柴犬）をシンボルとするANIMALSのDJ。' },
  { id: 'cat', image: 'assets/artists/cat.webp', sound: 'assets/sounds/ネコ鳴き声.wav', symbol: 'CAT', name: 'Tiffany', color: '#ff91ce', bio: 'CATをシンボルとするANIMALSのDJ。' },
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
