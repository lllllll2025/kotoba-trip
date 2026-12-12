(() => {
  // The reading is also the audio key. Homographs such as 一日 have distinct audio.
  const sound = new Map();
  function row(label, form, reading, meaning = '') {
    sound.set(reading, reading);
    return {label, form, reading, meaning};
  }
  const forms = [
    ['辞书形','词典中的原形。'], ['ます形','向不太熟悉的人礼貌叙述。'],
    ['て形','接ください来提出请求，也能连接动作。'], ['た形','普通体过去或完成。'],
    ['ない形','普通体否定。'], ['可能形','表示有能力或条件做某事。'],
    ['意向形','表达自己的意愿或向伙伴提议。'], ['命令形','直接的命令语气，多见于号令、紧急情况。'],
    ['ば形','把动作当作条件。'], ['受身形','从受到动作影响的一方来叙述。'],
    ['使役形','让别人做，或允许别人做。']
  ];
  // あ・い・え・お columns, followed by the sound change before て and た.
  const endings = {
    う:['わ','い','え','お','って','った'],く:['か','き','け','こ','いて','いた'],
    ぐ:['が','ぎ','げ','ご','いで','いだ'],す:['さ','し','せ','そ','して','した'],
    つ:['た','ち','て','と','って','った'],ぬ:['な','に','ね','の','んで','んだ'],
    ぶ:['ば','び','べ','ぼ','んで','んだ'],む:['ま','み','め','も','んで','んだ'],
    る:['ら','り','れ','ろ','って','った']
  };
  const verbs = [
    ['会う','あう','见面',1],['書く','かく','写',1],['泳ぐ','およぐ','游泳',1],['話す','はなす','说话',1],
    ['待つ','まつ','等待',1],['死ぬ','しぬ','死亡',1],['遊ぶ','あそぶ','玩',1],['読む','よむ','阅读',1],
    ['帰る','かえる','回去',1],['行く','いく','去',1],['食べる','たべる','吃',2],['見る','みる','看',2],
    ['起きる','おきる','起床',2],['する','する','做',3],['来る','くる','来',3]
  ];
  function conjugate(word, group, exception, phonetic = false) {
    if (group === 3) {
      if (word === 'する') return ['する','します','して','した','しない','できる','しよう','しろ','すれば','される','させる'];
      return phonetic
        ? ['くる','きます','きて','きた','こない','こられる','こよう','こい','くれば','こられる','こさせる']
        : ['来る','来ます','来て','来た','来ない','来られる','来よう','来い','来れば','来られる','来させる'];
    }
    const stem = word.slice(0,-1);
    if (group === 2) return [word,...['ます','て','た','ない','られる','よう','ろ','れば','られる','させる'].map(suffix=>stem+suffix)];
    const [a,i,e,o,te,ta] = endings[word.slice(-1)];
    return [word,...[i+'ます', exception?'って':te, exception?'った':ta, a+'ない', e+'る', o+'う', e, e+'ば', a+'れる', a+'せる'].map(suffix=>stem+suffix)];
  }
  const groupNotes = [
    '',
    '一类・五段动词。词尾按活用移到不同元音段，再接相应词尾。て形和た形需要记音变。',
    '二类・一段动词。去掉词尾る，再接相应词尾。可能形和受身形外形相同，意思要看语境。',
    '三类・不规则动词。する的可能形是できる；来る的读音会在く、き、こ之间变换。'
  ];
  const verbTopics = verbs.map(([verb,reading,meaning,group]) => {
    const written = conjugate(verb,group,verb==='行く');
    const spoken = conjugate(reading,group,verb==='行く',true);
    const special = {帰る:'「帰る」虽然以える结尾，仍是一类动词，看「帰ります」的り。',行く:'「行く」的て形和た形特殊，读いって、いった。',会う:'词尾う的あ段变化使用わ，注意「あわない」。',死ぬ:'受身形式可用于间接受害，如宠物去世使饲主感到痛苦。'}[verb] || '';
    return {name:verb+' · '+meaning, guide:groupNotes[group]+special,
      writtenQuestion:true, rows:forms.map(([label,note],index)=>row(label,written[index],spoken[index],note))};
  });
  function topic(name,guide,list,question = '哪一个读法正确？') {
    return {name,guide,rows:list.map(fields=>row(...fields)),question};
  }
  const adjectives = [
    topic('い形容词 · 高い','形容高低或价格。い形容词直接修饰名词，活用时换掉末尾的い。',[
      ['现在肯定','高いです','たかいです','很高、很贵'],['现在否定','高くないです','たかくないです','不高、不贵'],
      ['过去肯定','高かったです','たかかったです','过去很高'],['过去否定','高くなかったです','たかくなかったです','过去不高'],
      ['连接两个性质','高くて','たかくて','又高又……'],['条件','高ければ','たかければ','如果高'],
      ['修饰动词','高く','たかく','往高处；程度高地'],['修饰名词','高い山','たかいやま','高山'],['名词化','高さ','たかさ','高度']
    ]),
    topic('特殊い形容词 · いい','「いい」也写作「良い」。活用使用よい的词干よ，避免误读成いくない。',[
      ['现在肯定','いいです','いいです','很好'],['现在否定','よくないです','よくないです','不好'],['过去肯定','よかったです','よかったです','过去很好'],
      ['过去否定','よくなかったです','よくなかったです','过去不好'],['连接','よくて','よくて','很好，而且……'],
      ['条件','よければ','よければ','如果好；如果方便'],['样态','よさそうです','よさそうです','看上去不错']
    ]),
    topic('な形容词 · 静か','な形容词接名词时用な，接动词时用に。礼貌形式的过去、否定与名词句相同。',[
      ['现在肯定','静かです','しずかです','很安静'],['现在否定','静かではありません','しずかではありません','不安静'],
      ['过去肯定','静かでした','しずかでした','过去很安静'],['过去否定','静かではありませんでした','しずかではありませんでした','过去不安静'],
      ['连接两个性质','静かで','しずかで','安静而且……'],['条件','静かなら','しずかなら','如果安静'],
      ['修饰动词','静かに','しずかに','安静地'],['修饰名词','静かな部屋','しずかなへや','安静的房间'],['名词化','静かさ','しずかさ','宁静的程度']
    ])
  ].map(t=>({...t,writtenQuestion:true}));

  const digit = ['','いち','に','さん','よん','ご','ろく','なな','はち','きゅう'];
  function number(n) {
    if (n===0) return 'ぜろ';
    if (n>=10000) return number(Math.floor(n/10000))+'まん'+(n%10000?number(n%10000):'');
    let value = '';
    const thousands = Math.floor(n/1000), hundreds = Math.floor(n/100)%10, tens = Math.floor(n/10)%10;
    if (thousands) value+=({1:'せん',3:'さんぜん',8:'はっせん'})[thousands] || digit[thousands]+'せん';
    if (hundreds) value+=({1:'ひゃく',3:'さんびゃく',6:'ろっぴゃく',8:'はっぴゃく'})[hundreds] || digit[hundreds]+'ひゃく';
    if (tens) value+=(tens===1?'':digit[tens])+'じゅう';
    return value+digit[n%10];
  }
  const range = (start,end) => Array.from({length:end-start+1},(_,i)=>start+i);
  const numItems = (numbers,suffix,reader,unit='') => numbers.map(n=>[String(n)+suffix,String(n)+suffix,reader(n),unit?String(n)+unit:'']);
  const numbers = topic('数与价格','十、百、千前面的一通常省略。三百、六百、八百以及三千、八千会发生音变。四、七、九有多种读法，量词和固定搭配会影响选择。',[
    ...numItems([0,...range(1,12),20,21,40,70,90,100,300,600,800,1000,3000,8000,10000,100000], '',number),
    ['348日元','三百四十八円','さんびゃくよんじゅうはちえん','点单结账'],['1600日元','千六百円','せんろっぴゃくえん','车站买票'],
    ['8000日元','八千円','はっせんえん','结算房费'],['询问价格','いくらですか','いくらですか','多少钱？']
  ]);
  const months = topic('月份与星期','四月、七月、九月有固定读音。先记日期是「がつ」，经过几个月用「かげつ」。',[
    ...numItems(range(1,12),'月',n=>(({4:'し',7:'しち',9:'く'})[n]||number(n))+'がつ'),
    ...[['星期一','月曜日','げつようび'],['星期二','火曜日','かようび'],['星期三','水曜日','すいようび'],['星期四','木曜日','もくようび'],
      ['星期五','金曜日','きんようび'],['星期六','土曜日','どようび'],['星期日','日曜日','にちようび']]
  ]);
  const dayExceptions = {1:'ついたち',2:'ふつか',3:'みっか',4:'よっか',5:'いつか',6:'むいか',7:'なのか',8:'ようか',9:'ここのか',10:'とおか',14:'じゅうよっか',17:'じゅうしちにち',19:'じゅうくにち',20:'はつか',24:'にじゅうよっか',27:'にじゅうしちにち',29:'にじゅうくにち'};
  const dates = topic('1日至31日','一日至十日有固有读法，十四日、二十日、二十四日也需单记。注意十七、十九等日期中しち、く的读音。「一日」作时长时读いちにち。',[
    ...numItems(range(1,31),'日',n=>dayExceptions[n]||number(n)+'にち'),
    ['一天的时长','一日','いちにち','一整天'],['问日期','何日ですか','なんにちですか','几号？']
  ]);
  const hours = topic('整点与时长','四点よじ、七点しちじ、九点くじ。钟点的じ后加かん表示小时数；四小时读よじかん。',[
    ...numItems(range(0,12),'時',n=>(({0:'れい',4:'よ',7:'しち',9:'く'})[n]||number(n))+'じ'),
    ['下午四点半','午後四時半','ごごよじはん'],['早上七点','午前七時','ごぜんしちじ'],
    ['四小时','四時間','よじかん'],['七小时','七時間','しちじかん'],['九小时','九時間','くじかん'],
    ['三天','三日間','みっかかん'],['两周','二週間','にしゅうかん'],['一个月','一か月','いっかげつ'],['半年','半年','はんとし']
  ]);
  const minuteSmall = ['','いっぷん','にふん','さんぷん','よんぷん','ごふん','ろっぷん','ななふん','はっぷん','きゅうふん'];
  function minute(n) {
    const tens=Math.floor(n/10),unit=n%10;
    if (!unit) return (tens===1?'':digit[tens])+'じゅっぷん';
    return (tens?number(tens*10):'')+minuteSmall[unit];
  }
  const minutes = topic('几分几秒','分有ふん、ぷん两种读法。过十的数看末尾：十一分じゅういっぷん，二十分にじゅっぷん。十也可读じっぷん。',[
    ...numItems([...range(1,12),15,18,20,21,24,30,45,50,59],'分',minute),
    ['询问分钟数','何分','なんぷん'],['三十秒','三十秒','さんじゅうびょう'],['十点过一分','十時一分','じゅうじいっぷん']
  ]);
  const countWord = ['ひとつ','ふたつ','みっつ','よっつ','いつつ','むっつ','ななつ','やっつ','ここのつ','とお'];
  const counterDefs = [
    ['人数','人','人数一人、两人使用固有读法；四人是よにん。七人可读しちにん或ななにん，此处示范しちにん。',['ひとり','ふたり','さんにん','よにん','ごにん','ろくにん','しちにん','はちにん','きゅうにん','じゅうにん'],'なんにん'],
    ['一般物品','つ','十个读とお，不接つ。十一以上通常换用合适的量词。',countWord,'いくつ'],
    ['小件物品','個','点心、水果等小东西可用個。注意いっこ、ろっこ、はっこ。',['いっこ','にこ','さんこ','よんこ','ごこ','ろっこ','ななこ','はっこ','きゅうこ','じゅっこ'],'なんこ'],
    ['细长物品','本','铅笔、瓶子等细长物用本。读音在ほん、ぼん、ぽん之间变换。',['いっぽん','にほん','さんぼん','よんほん','ごほん','ろっぽん','ななほん','はっぽん','きゅうほん','じゅっぽん'],'なんぼん'],
    ['小动物','匹','猫狗等小动物用匹。注意一匹、三匹、六匹、八匹的音变。',['いっぴき','にひき','さんびき','よんひき','ごひき','ろっぴき','ななひき','はっぴき','きゅうひき','じゅっぴき'],'なんびき'],
    ['杯碗','杯','按杯或碗点饮料与餐点。注意一杯いっぱい也是日常常见读音。',['いっぱい','にはい','さんばい','よんはい','ごはい','ろっぱい','ななはい','はっぱい','きゅうはい','じゅっぱい'],'なんばい'],
    ['书册','冊','书、手帖等装订成册的物品用冊。',['いっさつ','にさつ','さんさつ','よんさつ','ごさつ','ろくさつ','ななさつ','はっさつ','きゅうさつ','じゅっさつ'],'なんさつ'],
    ['薄片','枚','纸、卡片、邮票等扁平物品用枚，通常没有促音变化。',range(1,10).map(n=>number(n)+'まい'),'なんまい'],
    ['机器车辆','台','车辆、电器等常用台。',range(1,10).map(n=>number(n)+'だい'),'なんだい'],
    ['次数','回','问去过几次、重复几遍用回。一回、六回、八回等有促音。',['いっかい','にかい','さんかい','よんかい','ごかい','ろっかい','ななかい','はっかい','きゅうかい','じゅっかい'],'なんかい'],
    ['楼层','階','楼层的三階是さんがい；三回“第三次、三次”则是さんかい。',['いっかい','にかい','さんがい','よんかい','ごかい','ろっかい','ななかい','はっかい','きゅうかい','じゅっかい'],'なんがい'],
    ['年龄','歳','一岁、八岁、十岁会有促音。二十岁常用はたち。',['いっさい','にさい','さんさい','よんさい','ごさい','ろくさい','ななさい','はっさい','きゅうさい','じゅっさい'],'なんさい']
  ];
  const nativeWritten = ['一つ','二つ','三つ','四つ','五つ','六つ','七つ','八つ','九つ','十'];
  const counters = counterDefs.map(([name,suffix,guide,readings,ask]) => {
    const items=readings.map((reading,i)=>{
      const form = suffix==='つ' ? nativeWritten[i] : (i+1)+suffix;
      return [form,form,reading];
    });
    if (suffix==='歳') items.push(['20岁','二十歳','はたち'],['21岁','二十一歳','にじゅういっさい']);
    items.push(['询问数量',suffix==='つ'?'いくつ':'何'+suffix,ask]);
    return topic(name+' · '+suffix,guide,items);
  });
  const respect = topic('称呼对方的行动','尊敬语让受尊重的人作动作主体。场景题中，留意究竟是谁去、谁看、谁说。',[
    ['老师来了','先生がいらっしゃいました。','せんせいがいらっしゃいました。','来る、行く、いる → いらっしゃる，ます形为いらっしゃいます。'],
    ['客人说的','お客様がおっしゃいました。','おきゃくさまがおっしゃいました。','言う → おっしゃる'],
    ['老师看资料','先生が資料をご覧になります。','せんせいがしりょうをごらんになります。','見る → ご覧になる'],
    ['老师喝茶','先生がお茶を召し上がります。','せんせいがおちゃをめしあがります。','食べる、飲む → 召し上がる'],
    ['询问老师会做什么','先生は何をなさいますか。','せんせいはなにをなさいますか。','する → なさる，ます形为なさいます。'],
    ['问老师知不知道','先生はご存じですか。','せんせいはごぞんじですか。','知っている → ご存じです'],
    ['老师已经回去','先生はもうお帰りになりました。','せんせいはもうおかえりになりました。','お＋动词ます形去ます＋になる'],
    ['请来宾入场','どうぞお入りください。','どうぞおはいりください。','お～ください用于邀请对方行动。'],
    ['老师今晚返回','先生は今夜戻られます。','せんせいはこんやもどられます。','语境中的（ら）れる可以表示尊敬。']
  ]);
  const humble = topic('讲述自己一方的行动','向外人说自己或自己团队的行为，可用自谦语。对方的动作若由自己承受恩惠，用ていただく表达。',[
    ['我叫美咲','美咲と申します。','みさきともうします。','言う → 申す'],
    ['我明天拜访您','明日そちらに伺います。','あしたそちらにうかがいます。','訪ねる、聞く → 伺う'],
    ['我拜读了来信','お手紙を拝見しました。','おてがみをはいけんしました。','見る → 拝見する'],
    ['我从京都来','京都から参りました。','きょうとからまいりました。','来る、行く → 参る'],
    ['由我带路','私がご案内いたします。','わたしがごあんないいたします。','する → いたす'],
    ['我在接待处','受付におります。','うけつけにおります。','いる → おる'],
    ['我收下这本书','この本をいただきます。','このほんをいただきます。','もらう → いただく。也可作食べる、飲む的自谦语。'],
    ['我有幸见到老师','先生にお目にかかりました。','せんせいにおめにかかりました。','会う → お目にかかる'],
    ['我替您拿行李','お荷物をお持ちします。','おにもつをおもちします。','お＋动词ます形去ます＋する'],
    ['我请您再说一次','もう一度おっしゃっていただけますか。','もういちどおっしゃっていただけますか。','ていただけますか用于请求对方帮忙。'],
    ['请允许我发表','発表させていただきます。','はっぴょうさせていただきます。','させていただく表示有礼地接受许可。']
  ]);
  const encounters = topic('相遇、拜访与告别','先看说话人的身份、时间与行动方向，再挑选招呼语。',[
    ['早上遇见店主','おはようございます。','おはようございます。','早上好。'],['白天路上遇见邻居','こんにちは。','こんにちは。','你好。'],
    ['晚上来赴约','こんばんは。','こんばんは。','晚上好。'],['睡前道晚安','おやすみなさい。','おやすみなさい。','晚安。'],
    ['初次介绍自己','はじめまして。','はじめまして。','初次见面。'],['初次见面拜托今后关照','よろしくお願いします。','よろしくおねがいします。','请多关照。'],
    ['进别人家时','お邪魔します。','おじゃまします。','打扰了。'],['从别人家告辞','お邪魔しました。','おじゃましました。','打扰您了。'],
    ['自己出门时','行ってきます。','いってきます。','我出门了。'],['对出门的人说','行ってらっしゃい。','いってらっしゃい。','一路小心。'],
    ['自己回到家','ただいま。','ただいま。','我回来了。'],['迎接刚到家的家人','お帰りなさい。','おかえりなさい。','欢迎回来。']
  ]);
  const courtesy = topic('餐桌、工作与服务','这些短句往往作为一个整体使用，掌握说话时机比逐字翻译更容易。',[
    ['动筷子前','いただきます。','いただきます。','我开动了。'],['用餐完毕','ごちそうさまでした。','ごちそうさまでした。','谢谢款待。'],
    ['店员迎接顾客','いらっしゃいませ。','いらっしゃいませ。','欢迎光临。'],['请顾客稍候','少々お待ちください。','しょうしょうおまちください。','请稍等。'],
    ['提醒或道歉','すみません。','すみません。','不好意思。'],['郑重道谢','ありがとうございます。','ありがとうございます。','感谢您。'],
    ['自己比同事先下班','お先に失礼します。','おさきにしつれいします。','我先告辞了。'],['对下班的同事道辛苦','お疲れさまでした。','おつかれさまでした。','辛苦了。'],
    ['请生病的朋友保重','お大事に。','おだいじに。','请保重。'],['礼貌地请求再说一遍','もう一度お願いします。','もういちどおねがいします。','请再说一次。'],
    ['向客户致例行问候','いつもお世話になっております。','いつもおせわになっております。','承蒙您一直关照。']
  ]);
  // Relative levels for citation-form Tokyo pitch, with が to expose the drop.
  const pitches = [
    {name:'はしが · 筷子、桥、边缘',guide:'把「は・し・が」分成三拍。只说「はし」时，橋与端都可以从低到高；接上が，才能看清第二拍之后有没有下降。',pitch:true,rows:[
      {word:'箸が',gloss:'筷子',moras:'はしが',levels:'HLL',accent:'① 头高型',drop:'は之后下降'},
      {word:'橋が',gloss:'桥',moras:'はしが',levels:'LHL',accent:'② 尾高型',drop:'し之后下降'},
      {word:'端が',gloss:'边缘',moras:'はしが',levels:'LHH',accent:'⓪ 平板型',drop:'没有词汇性的下降'}
    ]},
    {name:'あめが · 雨和糖',guide:'「あ・め・が」的假名和拍数都一样。对照下降的位置，再试着用自己的声音区分雨与糖。',pitch:true,rows:[
      {word:'雨が',gloss:'雨',moras:'あめが',levels:'HLL',accent:'① 头高型',drop:'あ之后下降'},
      {word:'飴が',gloss:'糖',moras:'あめが',levels:'LHH',accent:'⓪ 平板型',drop:'没有词汇性的下降'}
    ]}
  ];
  const categories = [
    {name:'动词活用',topics:verbTopics},{name:'形容词',topics:adjectives},
    {name:'数字与时间',topics:[numbers,months,dates,hours,minutes]},
    {name:'人数与量词',topics:counters},{name:'寒暄与敬语',topics:[encounters,courtesy,respect,humble].map(t=>({...t,scenario:true}))},
    {name:'音高重音',topics:pitches}
  ];
  window.REFERENCE_AUDIO = [...sound];

  const css = `
    .ref-room{color:#333129;font-size:1rem;line-height:1.65}
    .ref-room [hidden]{display:none!important}.ref-room .ref-nav,.ref-room .ref-actions{display:flex;flex-wrap:wrap;gap:.45rem;margin:.6rem 0}
    .ref-room button,.ref-room select{font:inherit}.ref-room button{cursor:pointer}
    .ref-room .ref-nav button,.ref-room .ref-actions button,.ref-room .ref-next{border:1px solid #ccc3b3;background:#fffdf7;padding:.42rem .8rem;border-radius:.45rem;color:#373027}
    .ref-room .ref-nav [aria-pressed=true],.ref-room .ref-actions [aria-pressed=true]{background:#a84631;color:white;border-color:#a84631}
    .ref-room select{margin:.55rem 0 .15rem;padding:.45rem;width:100%;border:1px solid #cfc7b8;border-radius:.45rem;color:inherit;background:#fffcf5}
    .ref-room p{margin:.45rem 0}.ref-room .ref-note,.ref-room .ref-card small{color:#625e52}
    .ref-room .ref-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(12rem,100%),1fr));gap:.5rem;margin-top:.8rem}
    .ref-room .ref-card{display:grid;gap:.15rem;align-content:start;text-align:left;background:#fffcf7;border:1px solid #e0d9cb;border-radius:.5rem;color:inherit;padding:.65rem .8rem}
    .ref-room .ref-card b{font-size:1.12rem;overflow-wrap:anywhere}.ref-room .ref-card small{font-size:.82rem}.ref-room .ref-card i{font-size:.87rem;color:#99503c;font-style:normal}
    .ref-room .ref-card:hover,.ref-room .ref-answers button:hover{border-color:#a84631}
    .ref-room .ref-quiz{margin-top:.8rem;border:1px solid #dcd2c2;border-radius:.6rem;padding:.85rem;background:#fbf7ef}
    .ref-room .ref-quiz h4{margin:.2rem 0 .6rem;font-size:1.06rem}.ref-room .ref-answers{display:grid;gap:.45rem;margin:.55rem 0}
    .ref-room .ref-answers button{padding:.5rem .65rem;border:1px solid #d7cdbd;text-align:left;background:white;color:inherit;border-radius:.4rem}
    .ref-room .ref-answers button:disabled{cursor:default}.ref-room .ref-answers .ref-hit{background:#eaf3e5;border-color:#78936b}.ref-room .ref-answers .ref-miss{border-color:#b15a44;color:#943b29}
    .ref-room button:focus-visible,.ref-room select:focus-visible{outline:2px solid #a84631;outline-offset:2px}
    .ref-room .ref-pitch{margin:.6rem 0;padding:.8rem 1rem;border:1px solid #e0d9cb;border-radius:.5rem;background:#fffcf7}
    .ref-room .ref-pitch strong{font-size:1.06rem}.ref-room .ref-pitch p{margin:.2rem 0}
    .ref-room .ref-graph{display:flex;align-items:start;gap:.28rem;height:3.65rem;margin:.5rem 0}
    .ref-room .ref-beat{display:grid;padding:.12rem .4rem 0;place-items:center;min-width:2.1rem;border-top:2px solid #a84631;font-weight:650;line-height:1.15}
    .ref-room .ref-beat.low{margin-top:.95rem;border-color:#81766a}.ref-room .ref-beat small{font-size:.72rem;font-weight:400;color:#61584e}
    .ref-room .ref-source{font-size:.82rem;color:#694c3e;text-decoration:underline}
  `;
  function element(tag,text,className) {
    const node=document.createElement(tag);
    if (text) node.textContent=text;
    if (className) node.className=className;
    return node;
  }
  function button(text,action,className) {
    const node=element('button',text,className);
    node.type='button';
    node.addEventListener('click',action);
    return node;
  }
  function shuffled(items) {
    const copy=items.slice();
    for (let i=copy.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [copy[i],copy[j]]=[copy[j],copy[i]];
    }
    return copy;
  }
  window.renderReference = function renderReference(el,play) {
    const root=element('div','','ref-room');
    const style=element('style',css);
    el.replaceChildren(style,root);
    let categoryIndex=0, topicIndex=0, mode='cards', deck=[], current, options=[], misses=new Set(), correct=false;
    const currentTopic=()=>categories[categoryIndex].topics[topicIndex];
    function reset() {
      deck=[];
      current=null;
    }
    function nextQuestion() {
      const t=currentTopic(), previous=current;
      if (!deck.length) {
        deck=shuffled(t.rows);
        if (deck.length>1 && deck[deck.length-1]===previous) [deck[0],deck[deck.length-1]]=[deck[deck.length-1],deck[0]];
      }
      current=deck.pop();
      const optionText=r=>mode==='ear'?r.label:(t.scenario||t.writtenQuestion?r.form:r.reading);
      // Some forms coincide, e.g. 見られる can be both passive and potential.
      const seen=new Set([optionText(current)]);
      const distractors=shuffled(t.rows).filter(r=>{
        if (r.reading===current.reading || seen.has(optionText(r))) return false;
        seen.add(optionText(r));
        return true;
      }).slice(0,2);
      options=shuffled([current,...distractors]);
      misses=new Set();
      correct=false;
    }
    function graph(example) {
      const chart=element('div','','ref-graph');
      const labels=[...example.levels].map(level=>level==='H'?'高':'低');
      chart.setAttribute('role','img');
      chart.setAttribute('aria-label',[...example.moras].map((m,i)=>m+' '+labels[i]).join('，'));
      [...example.moras].forEach((m,i)=>{
        const beat=element('span',m,'ref-beat '+(example.levels[i]==='H'?'high':'low'));
        beat.lang='ja';
        beat.setAttribute('aria-hidden','true');
        beat.append(element('small',example.levels[i]+' '+labels[i]));
        chart.append(beat);
      });
      return chart;
    }
    function renderPitch(t) {
      root.append(element('p','H 表示相对高，L 表示相对低。数字是发生下降之前的拍数，⓪表示没有词汇性的下降。图中采用东京式单独说这个短语时的典型音型；连句时音高会随语调变化。','ref-note'));
      if(mode==='cards'){
        t.rows.forEach(r=>{
          const card=element('div','','ref-pitch');
          card.append(element('strong',r.word+' · '+r.gloss),graph(r),element('p',r.accent+' · '+r.drop));
          root.append(card);
        });
        const source=element('a','延伸阅读 · 日本国际交流基金的重音说明','ref-source');
        source.href='https://www.jpf.go.jp/j/project/japanese/teach/tsushin/research/202503.html';
        source.target='_blank';source.rel='noopener noreferrer';
        root.append(source);
        return;
      }
      if(!current){
        if(!deck.length) deck=shuffled(t.rows);
        current=deck.pop();
        options=shuffled(t.rows);
        misses=new Set();correct=false;
      }
      const box=element('section','','ref-quiz');
      box.append(element('h4',mode==='mapping'?'哪一个词符合图中的下降位置？':'「'+current.word+'」的下降位置在哪里？'));
      if(mode==='mapping') box.append(graph(current));
      const answers=element('div','','ref-answers');
      options.forEach(r=>{
        const choice=button(mode==='mapping'?r.word+' · '+r.gloss:r.drop,()=>{
          if(r===current) correct=true;
          else misses.add(r);
          render();
        });
        choice.disabled=correct||misses.has(r);
        if(correct&&r===current) choice.className='ref-hit';
        if(misses.has(r)) choice.className='ref-miss';
        answers.append(choice);
      });
      const feedback=element('p',correct?'答对了。'+current.word+' · '+current.accent+'，'+current.drop+'。':misses.size?'再看一遍，留意助词が的高度。':'');
      feedback.setAttribute('role','status');
      box.append(answers,feedback);
      if(correct) box.append(button('下一题',()=>{current=null;render();},'ref-next'));
      root.append(box);
    }
    function render(focusTopic=false) {
      root.replaceChildren();
      const menu=element('div','','ref-nav');
      menu.setAttribute('aria-label','速查分类');
      categories.forEach((category,i)=>{
        const tab=button(category.name,()=>{categoryIndex=i;topicIndex=0;mode='cards';reset();render(true);});
        tab.setAttribute('aria-pressed',String(categoryIndex===i));
        menu.append(tab);
      });
      const selector=element('select');
      selector.setAttribute('aria-label','选择练习项目');
      categories[categoryIndex].topics.forEach((t,i)=>selector.append(new Option(t.name,String(i),i===topicIndex,i===topicIndex)));
      selector.onchange=()=>{topicIndex=Number(selector.value);reset();render(true);};
      const t=currentTopic();
      const note=element('p',t.guide,'ref-note');
      const actions=element('div','','ref-actions');
      const modes=t.pitch?[['cards','读图速查'],['mapping','看图选词'],['pattern','判断下降点']]
        :[['cards','点读速查'],['recall',t.scenario?'情景应答':'辨认变化'],['ear','听音挑战']];
      modes.forEach(([id,label])=>{
        const item=button(label,()=>{mode=id;reset();render();});
        item.setAttribute('aria-pressed',String(mode===id));
        actions.append(item);
      });
      root.append(menu,selector,note,actions);
      if (focusTopic) selector.focus({preventScroll:true});
      if (t.pitch) {renderPitch(t);return;}
      if (mode==='cards') {
        const cards=element('div','','ref-cards');
        t.rows.forEach(r=>{
          const card=button('',()=>play(r.reading),'ref-card');
          card.setAttribute('aria-label','听 '+r.form+'，'+r.label);
          const label=r.form===r.label?'':r.label;
          if (label) card.append(element('small',label));
          const form=element('b',r.form);
          form.lang='ja';
          const reading=element('i','▷ '+r.reading);
          reading.lang='ja';
          card.append(form,reading);
          if (r.meaning) card.append(element('small',r.meaning));
          cards.append(card);
        });
        root.append(cards);
        return;
      }
      if (!current) nextQuestion();
      const box=element('section','','ref-quiz');
      const prompt=mode==='ear'?'听示范，选出对应的项目。':t.scenario?'「'+current.label+'」时，你会怎么说？':t.writtenQuestion?'请选择「'+t.name+'」的'+current.label+'。':'「'+current.label+'」怎么读？';
      box.append(element('h4',prompt));
      if (mode==='ear') box.append(button('▷ 播放题音',()=>play(current.reading),'ref-next'));
      const answers=element('div','','ref-answers');
      options.forEach(r=>{
        const label=mode==='ear'?r.label:(t.scenario||t.writtenQuestion?r.form:r.reading);
        const choice=button(label,()=>{
          if (r===current) {correct=true;play(current.reading);}
          else misses.add(r);
          render();
        });
        if (mode!=='ear') choice.lang='ja';
        choice.disabled=correct||misses.has(r);
        if (correct&&r===current) choice.className='ref-hit';
        if (misses.has(r)) choice.className='ref-miss';
        answers.append(choice);
      });
      box.append(answers);
      const feedback=element('p');
      feedback.setAttribute('role','status');
      feedback.textContent=correct?'答对了。'+current.form+'（'+current.reading+'）'+(current.meaning?' · '+current.meaning:''):misses.size?'再试一次。可以回到「点读速查」比较这一组。':'';
      box.append(feedback);
      if (correct) box.append(button('下一题',()=>{nextQuestion();render();},'ref-next'));
      root.append(box);
    }
    render();
  };
})();
