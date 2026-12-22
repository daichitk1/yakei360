import re
s=open('app/info.js').read()
Y='''  kitanaka: {
    look: 340, pit: -7, n: ['横浜北仲ノット 46階', 'Yokohama Kitanaka Knot 46F'], s: ['北仲ノット', 'Kitanaka Knot'], a: ['馬車道', 'Bashamichi'],
    date: ['地上154mから港を見下ろす。無料で入れて、ソファもある。', 'The harbour from 154 m up, free to enter, with sofas to sit on.'],
    photo: ['観覧車と新港地区を斜め上から。ガラスに寄せて反射を消す。', 'The Ferris wheel and Shinko from above. Get close to the glass to kill reflections.'],
    tour: ['馬車道駅の真上。最初に街の全体をつかめる。', 'Right above Bashamichi Station. A good first look at the whole city.'],
    h: ['無料開放は21:00まで。貸切などで入れない日がある', 'Free access until 21:00; closed to visitors on some dates'], fee: FREE, off: ['12月21〜25日と31日の17:00〜22:00は宿泊者と予約者のみ', 'Hotel and restaurant guests only 17:00–22:00 on 21–25 and 31 Dec'], way: ['馬車道駅直結', 'Directly connected to Bashamichi Station'], min: 3, in: 1,
    warn: ['ホテルの共用スペース。行く前に公式サイトで入れる時間を確かめる。', 'This is a hotel lounge. Check the official site for visitor hours first.'], comfort: 90, near: 88, url: 'https://hoshinoresorts.com/ja/hotels/omo5yokohamabashamichi/'
  },
  cosmoclock: {
    look: 112, pit: -8, n: ['コスモクロック21', 'Cosmo Clock 21'], a: ['みなとみらい', 'Minato Mirai'],
    date: ['約15分、二人だけの部屋で港の上へ。', 'Fifteen minutes above the harbour in a cabin of your own.'],
    photo: ['赤レンガと大さん橋を真上から。揺れるので速めのシャッターで。', 'Red Brick Warehouse and Osanbashi from above. Use a fast shutter, as the cabin moves.'],
    tour: ['横浜の夜景の主役に、乗る側で。', 'See Yokohama from inside its best-known light.'],
    h: ['日によって変わる（受付は閉園15分前まで）', 'Varies by day (last ride 15 min before closing)'], fee: ['1人 1,000円', '¥1,000 per person'], off: ['木曜を中心に休園日あり', 'Closed on some days, mostly Thursdays'], way: ['みなとみらい駅から徒歩約2分', 'About 2 min on foot from Minatomirai Station'], min: 2, in: 1, pay: 1,
    warn: ['17〜20時ごろは混みやすい。', 'Queues are longest around 17:00–20:00.'], comfort: 88, near: 90, url: 'https://cosmoworld.jp/cosmoclock21/'
  },
  nipponmaru: {
    look: 62, n: ['日本丸メモリアルパーク', 'Nippon Maru Memorial Park'], s: ['日本丸', 'Nippon Maru'], a: ['桜木町', 'Sakuragicho'],
    date: ['芝生の斜面に座って観覧車を正面に。', 'Sit on the grass slope with the Ferris wheel straight ahead.'],
    photo: ['帆船とランドマークタワーを一枚に。', 'The tall ship and Landmark Tower in one frame.'],
    tour: ['桜木町駅を出てすぐ。汽車道の手前で寄れる。', 'Close to Sakuragicho Station, just before Kishamichi.'],
    h: ['公園は出入り自由（帆船と博物館は17:00まで）', 'Park always accessible (ship and museum close at 17:00)'], fee: FREE, way: ['桜木町駅から徒歩約5分', 'About 5 min on foot from Sakuragicho Station'], min: 5, all: 1,
    warn: ['芝生は雨のあとに濡れる。', 'The grass stays wet after rain.'], comfort: 78, near: 86, url: 'https://www.nippon-maru.or.jp/'
  },
  americayama: {
    look: 356, n: ['アメリカ山公園', 'America-yama Park'], s: ['アメリカ山', 'America-yama'], a: ['山手・元町', 'Yamate / Motomachi'],
    date: ['駅の屋上にある庭。冬は3月初めごろまで灯りが入る。', 'A garden on top of the station, lit through the winter.'],
    photo: ['花壇ごしにマリンタワー。', 'Marine Tower over the flower beds.'],
    tour: ['駅から上がるだけで山手の丘へ。港の見える丘公園の前に。', 'An easy way up to the Yamate hill, on the way to Harbor View Park.'],
    h: ['6:00–23:00', '6:00–23:00'], fee: FREE, way: ['元町・中華街駅直結', 'Directly connected to Motomachi-Chukagai Station'], min: 1,
    warn: ['周りは住宅。声は控えめに。', 'Homes are close by, so keep your voice down.'], comfort: 82, near: 74, url: 'https://www.city.yokohama.lg.jp/'
  },
  takashima: {
    look: 172, n: ['高島水際線公園', 'Takashima Waterfront Park'], s: ['高島水際線', 'Takashima'], a: ['新高島', 'Shin-Takashima'],
    date: ['人が少ない川ぞいの芝生。静かに話せる。', 'Quiet grass by the river, with few people around.'],
    photo: ['北側から見るみなとみらい。貨物列車が通ることもある。', 'Minato Mirai from the north, sometimes with a freight train passing.'],
    tour: ['横浜駅からみなとみらいへ歩く途中で。', 'A stop on the walk from Yokohama Station to Minato Mirai.'],
    h: NOH, fee: FREE, way: ['新高島駅から徒歩約10分', 'About 10 min on foot from Shin-Takashima Station'], min: 10,
    warn: ['夜は暗く人通りが少ない。', 'Dark and quiet at night.'], comfort: 62, near: 44, url: 'https://www.city.yokohama.lg.jp/nishi/kurashi/machizukuri_kankyo/jimusho/koen/koenshisetsu/ta/takasimasuisaisen.html'
  },
  portside: {
    look: 165, n: ['ポートサイド公園', 'Portside Park'], s: ['ポートサイド', 'Portside'], a: ['横浜駅東口', 'Yokohama Station East'],
    date: ['川ぞいの石畳を歩いて、ベンチでひと休み。', 'Stroll the stone riverside path and rest on a bench.'],
    photo: ['対岸のビル群を川に映して。', 'The towers across the river, with their reflections.'],
    tour: ['横浜駅から歩いて行ける水ぎわ。', 'Waterside within walking distance of Yokohama Station.'],
    h: NOH, fee: FREE, way: ['横浜駅から徒歩約15分', 'About 15 min on foot from Yokohama Station'], min: 15,
    warn: ['住宅が近い。夜は静かに。', 'Homes are close by, so keep it quiet at night.'], comfort: 72, near: 66, url: 'https://www.kanagawa-kankou.or.jp/courses/yokohamaportside'
  },
  rinkosen: {
    look: 325, n: ['山下臨港線プロムナード', 'Yamashita Rinko Line Promenade'], s: ['臨港線プロムナード', 'Rinko Promenade'], a: ['日本大通り', 'Nihon-odori'],
    date: ['赤レンガから山下公園まで、一段高い道を並んで。', 'A raised path to walk side by side from Red Brick Warehouse to Yamashita Park.'],
    photo: ['象の鼻と観覧車を少し高い位置から。', 'Zo-no-hana and the Ferris wheel from slightly above.'],
    tour: ['昔の貨物線の高架。新港地区と山下公園をつなぐ。', 'A former freight viaduct linking Shinko and Yamashita Park.'],
    h: ['通行できる時間の公式な案内は確認できていません', 'We could not confirm official access hours'], fee: FREE, way: ['日本大通り駅から徒歩約5分', 'About 5 min on foot from Nihon-odori Station'], min: 5,
    warn: ['風が通る。冬は上着を。', 'Breezy, so bring a layer in winter.'], comfort: 66, near: 80, url: 'https://www.welcome.city.yokohama.jp/yakei/'
  },
  kamonyama: {
    look: 95, n: ['掃部山公園', 'Kamonyama Park'], a: ['桜木町', 'Sakuragicho'],
    date: ['丘の上の静かな公園。木の間にビルの灯り。', 'A quiet hilltop park with towers glowing between the trees.'],
    photo: ['井伊直弼像とランドマークタワー。春は桜と。', 'The Ii Naosuke statue with Landmark Tower, and cherry blossom in spring.'],
    tour: ['開港の歴史にふれる寄り道。', 'A detour into the story of the port’s opening.'],
    h: NOH, fee: FREE, way: ['桜木町駅から徒歩約12分（坂あり）', 'About 12 min on foot from Sakuragicho Station, uphill'], min: 12,
    warn: ['坂と階段がある。足もとが暗い。', 'Slopes and steps, with dim lighting.'], comfort: 60, near: 50, url: 'https://www.city.yokohama.lg.jp/nishi/kurashi/machizukuri_kankyo/jimusho/koen/kamonyama.html'
  },
'''
T='''  sunshine: {
    look: 184, pit: -7, n: ['サンシャイン60展望台', 'Sunshine 60 Observatory'], s: ['サンシャイン60', 'Sunshine 60'], a: ['池袋', 'Ikebukuro'],
    date: ['海抜251mの「空の公園」。芝生に座って夜景を見られる。', 'A park in the sky 251 m above sea level, with turf to sit on.'],
    photo: ['新宿の高層ビル群から東京タワーまで南側にそろう。', 'Shinjuku’s towers and Tokyo Tower line up to the south.'],
    tour: ['周りに高い建物が少なく、遠くまで見える。', 'Few tall neighbours, so the view runs a long way.'],
    h: ['11:00–21:00（最終入場は1時間前。時期により変わる）', '11:00–21:00 (last entry 1 hour before; varies by season)'], fee: ['大人 平日700円、土日祝900円、最繁忙期1,200円', 'Adult: ¥700 weekdays, ¥900 weekends and holidays, ¥1,200 peak'], way: ['東池袋駅から徒歩約3分', 'About 3 min on foot from Higashi-Ikebukuro Station'], min: 3, in: 1, pay: 1,
    warn: ['土日祝は混みやすい。', 'Busy on weekends and holidays.'], comfort: 90, near: 90, url: 'https://www.gotokyo.org/jp/spot/447/index.html'
  },
  asakusa: {
    look: 80, pit: 10, n: ['浅草文化観光センター 展望テラス', 'Asakusa Tourist Center Terrace'], s: ['浅草 展望テラス', 'Asakusa Terrace'], a: ['浅草', 'Asakusa'],
    date: ['8階のテラスからスカイツリー。無料で22時まで。', 'Skytree from an eighth-floor terrace, free until 22:00.'],
    photo: ['仲見世の灯りを見下ろし、横を向けばスカイツリー。', 'Look down on Nakamise’s lights, then turn to Skytree.'],
    tour: ['雷門の真向かい。浅草寺とあわせて。', 'Right opposite Kaminarimon. Pair it with Senso-ji.'],
    h: ['展望テラス 9:00–22:00', 'Terrace 9:00–22:00'], fee: FREE, way: ['浅草駅から徒歩約1分', 'About 1 min on foot from Asakusa Station'], min: 1, in: 1,
    warn: ['混む時間はエレベーターに並ぶ。', 'Expect a queue for the lift at busy times.'], comfort: 82, near: 92, url: 'https://tokyotouristinfo.com/detail/K0002'
  },
  kachidoki: {
    look: 30, n: ['勝鬨橋', 'Kachidoki Bridge'], a: ['築地・勝どき', 'Tsukiji / Kachidoki'],
    date: ['川風の中をゆっくり渡る。', 'A slow walk across in the river breeze.'],
    photo: ['水面に映るタワーマンションの灯り。', 'Tower lights reflected on the water.'],
    tour: ['築地から歩いて渡れる重要文化財の橋。', 'An Important Cultural Property you can cross on foot from Tsukiji.'],
    h: ['いつでも渡れる。橋の点灯は23時ごろまで', 'Open at all hours; bridge lights until about 23:00'], fee: FREE, way: ['勝どき駅から徒歩約6分', 'About 6 min on foot from Kachidoki Station'], min: 6, all: 1,
    warn: ['車の多い橋。歩道で立ち止まるときは後ろに気をつけて。', 'Busy with traffic, and the pavement is shared.'], comfort: 58, near: 72, url: 'https://www.kensetsu.metro.tokyo.lg.jp/'
  },
  eitai: {
    look: 196, n: ['永代橋', 'Eitaibashi Bridge'], a: ['日本橋・門前仲町', 'Nihonbashi / Monzen-nakacho'],
    date: ['青く照らされる橋。隅田川テラスも歩ける。', 'A bridge lit in blue, with the river terrace alongside.'],
    photo: ['佃のタワー群が川の先に並ぶ。', 'The Tsukuda towers line up beyond the river.'],
    tour: ['隅田川の橋めぐりの中ほどに。', 'A midpoint on a walk along the Sumida’s bridges.'],
    h: ['いつでも渡れる。橋の点灯は23時ごろまで', 'Open at all hours; bridge lights until about 23:00'], fee: FREE, way: ['水天宮前駅から徒歩約10分', 'About 10 min on foot from Suitengumae Station'], min: 10, all: 1,
    warn: ['風が強い日は寒い。', 'Cold on windy days.'], comfort: 60, near: 70, url: 'https://www.kensetsu.metro.tokyo.lg.jp/'
  },
  takeshiba: {
    look: 168, n: ['竹芝ふ頭', 'Takeshiba Pier'], a: ['竹芝・浜松町', 'Takeshiba / Hamamatsucho'],
    date: ['木のデッキにベンチが並ぶ。船の出る夜は旅の気分。', 'Benches on a wooden deck, and a hint of travel when the ships leave.'],
    photo: ['レインボーブリッジと停泊中の客船。', 'The Rainbow Bridge with a ship at berth.'],
    tour: ['伊豆・小笠原への玄関口。夜の出航が見られることも。', 'The gateway to the Izu and Ogasawara islands. You may catch a night departure.'],
    h: NOH, fee: FREE, way: ['竹芝駅から徒歩約1分', 'About 1 min on foot from Takeshiba Station'], min: 1,
    warn: ['海風が強い日は冷える。', 'Cold when the sea wind is up.'], comfort: 80, near: 80, url: 'https://www.gotokyo.org/jp/story/walks-and-tours/waterfront/exploring-seaside-charms/index.html'
  },
  marunouchi: {
    look: 97, n: ['東京駅 丸の内駅前広場', 'Tokyo Station Marunouchi Plaza'], s: ['丸の内駅前広場', 'Marunouchi Plaza'], a: ['丸の内', 'Marunouchi'],
    date: ['照らされた赤レンガ駅舎の前で待ち合わせ。', 'Meet in front of the floodlit red-brick station.'],
    photo: ['駅舎の中心線に立って左右対称に。空に青みが残るころがいい。', 'Stand on the centre line for symmetry, while the sky still has some blue.'],
    tour: ['改札を出てすぐ。帰りの電車の前に。', 'Right outside the gates, handy before your train home.'],
    h: ['広場は出入り自由', 'Plaza always accessible'], fee: FREE, way: ['東京駅 丸の内口を出てすぐ', 'Just outside the Marunouchi side of Tokyo Station'], min: 2, all: 1,
    warn: ['三脚は人の流れのじゃまにならない所で。', 'Keep tripods out of the flow of people.'], comfort: 70, near: 90, url: 'https://www.tokyostationcity.com/'
  },
  hibiya: {
    look: 318, pit: -4, n: ['日比谷 パークビューガーデン', 'Hibiya Park View Garden'], s: ['パークビューガーデン', 'Park View Garden'], a: ['日比谷', 'Hibiya'],
    date: ['6階の庭から、暗い森と街の灯りの境目を。', 'From a sixth-floor garden, see where the dark park meets the city lights.'],
    photo: ['日比谷通りの車の光と皇居外苑。', 'Traffic on Hibiya-dori with the Imperial Palace grounds behind.'],
    tour: ['映画や食事の前後に寄れる。', 'Easy to add before or after a film or dinner.'],
    h: ['施設の営業に準じる（レストランは23:00まで）', 'Follows the building’s hours (restaurants until 23:00)'], fee: FREE, way: ['日比谷駅直結', 'Directly connected to Hibiya Station'], min: 2,
    warn: ['催しで入れない所が出ることがある。', 'Parts may close for events.'], comfort: 80, near: 94, url: 'https://www.hibiya.tokyo-midtown.com/jp/'
  },
  azabudai: {
    look: 134, pit: 16, n: ['麻布台ヒルズ 中央広場', 'Azabudai Hills Central Green'], s: ['麻布台ヒルズ', 'Azabudai Hills'], a: ['麻布台・神谷町', 'Azabudai / Kamiyacho'],
    date: ['緑と水の広場から東京タワーを見上げる。', 'Look up at Tokyo Tower from a plaza of greenery and water.'],
    photo: ['超高層ビルを真下から、広角で。', 'Shoot the supertall tower from its foot with a wide lens.'],
    tour: ['東京タワーまで歩く前後に。', 'Before or after the walk to Tokyo Tower.'],
    h: NOH, fee: FREE, way: ['神谷町駅直結', 'Directly connected to Kamiyacho Station'], min: 3,
    warn: ['店の閉まる時刻は店ごとに違う。', 'Closing times differ by shop.'], comfort: 82, near: 90, url: 'https://www.azabudai-hills.com/'
  },
'''
i=s.index("  /* ───── 東京");s=s[:i]+Y+s[i:]
m=re.search(r"\n\};\nexport const NAME|\n\};",s[i:]);j=i+m.start();
if not s[:j].rstrip().endswith(','): s=s[:j].rstrip()+','+s[j:];j=s.index("\n};",i)
s=s[:j]+"\n"+T.rstrip().rstrip(',')+s[j:]
open('app/info.js','w').write(s)
