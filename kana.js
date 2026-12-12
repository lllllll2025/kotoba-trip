(() => {
  const groups = {
    basic: {name: "清音", note: "按 a、i、u、e、o 五个元音读每一行。现代基本假名共 46 个，含独占一拍的「ん」。", rows: [
      ["あ", "あ/a い/i う/u え/e お/o"], ["か", "か/ka き/ki く/ku け/ke こ/ko"],
      ["さ", "さ/sa し/shi す/su せ/se そ/so"], ["た", "た/ta ち/chi つ/tsu て/te と/to"],
      ["な", "な/na に/ni ぬ/nu ね/ne の/no"], ["は", "は/ha ひ/hi ふ/fu へ/he ほ/ho"],
      ["ま", "ま/ma み/mi む/mu め/me も/mo"], ["や", "や/ya - ゆ/yu - よ/yo"],
      ["ら", "ら/ra り/ri る/ru れ/re ろ/ro"], ["わ", "わ/wa - - - を/o"], ["ん", "ん/n - - - -"]
    ]},
    voiced: {name: "浊音与半浊音", note: "比较清音和加上「゛」后的声音。は 行还可以加「゜」，变成 pa、pi、pu、pe、po。", rows: [
      ["が", "が/ga ぎ/gi ぐ/gu げ/ge ご/go"], ["ざ", "ざ/za じ/ji ず/zu ぜ/ze ぞ/zo"],
      ["だ", "だ/da ぢ/ji づ/zu で/de ど/do"], ["ば", "ば/ba び/bi ぶ/bu べ/be ぼ/bo"],
      ["ぱ", "ぱ/pa ぴ/pi ぷ/pu ぺ/pe ぽ/po"]
    ]},
    glide: {name: "拗音", note: "い 段假名后接小写的 ゃ、ゅ、ょ，两个字合读一拍。点读后对照「きゃ」与分两拍的「き・や」。", rows: [
      ["き", "きゃ/kya きゅ/kyu きょ/kyo"], ["ぎ", "ぎゃ/gya ぎゅ/gyu ぎょ/gyo"],
      ["し", "しゃ/sha しゅ/shu しょ/sho"], ["じ", "じゃ/ja じゅ/ju じょ/jo"],
      ["ち", "ちゃ/cha ちゅ/chu ちょ/cho"], ["に", "にゃ/nya にゅ/nyu にょ/nyo"],
      ["ひ", "ひゃ/hya ひゅ/hyu ひょ/hyo"], ["び", "びゃ/bya びゅ/byu びょ/byo"],
      ["ぴ", "ぴゃ/pya ぴゅ/pyu ぴょ/pyo"], ["み", "みゃ/mya みゅ/myu みょ/myo"],
      ["り", "りゃ/rya りゅ/ryu りょ/ryo"]
    ]}
  };

  const rules = [
    {name:"促音", symbol:"っ", hint:"小「っ」自己占一拍。准备发后面的辅音，停住一拍再放开。", words:[
      ["来て","きて","き・て","请过来"],["切手","きって","き・っ・て","邮票"]
    ]},
    {name:"长音", symbol:"ー", hint:"把前一个元音延长一拍。片假名多用「ー」；平假名里还会遇到 おう、おお、えい、ええ 等写法。", words:[
      ["おばさん","おばさん","お・ば・さ・ん","阿姨"],["おばあさん","おばあさん","お・ば・あ・さ・ん","奶奶；老妇人"]
    ]},
    {name:"拨音", symbol:"ん", hint:"「ん」自己占一拍，不另加一个元音。用手指轻敲节拍，留足鼻音的一拍。", words:[
      ["小屋","こや","こ・や","小屋"],["今夜","こんや","こ・ん・や","今晚"]
    ]},
    {name:"拗音", symbol:"ゃ", hint:"小「ょ」与前面的假名合成一拍，大「よ」单独占一拍。听听这两个地点有什么不同。", words:[
      ["病院","びょういん","びょ・う・い・ん","医院"],["美容院","びよういん","び・よ・う・い・ん","美容院"]
    ]},
    {name:"片假名长音", symbol:"ー", hint:"长音线延长它左边的元音。「ビル」两拍，「ビール」三拍。", words:[
      ["ビル","びる","ビ・ル","楼房"],["ビール","びーる","ビ・ー・ル","啤酒"]
    ]}
  ];

  const special = {
    "は":"单独念 ha。用作提示话题的助词时读 wa。", "へ":"单独念 he。用作表示方向的助词时读 e。",
    "を":"现代标准日语通常读 o。书写时与「お」区分，常作宾语助词。",
    "ん":"这个鼻音自己占一拍。", "ぢ":"现代标准日语中通常与「じ」同音。", "づ":"现代标准日语中通常与「ず」同音。"
  };
  const katakana = value => Array.from(value, char => {
    const code = char.charCodeAt(0);
    return code >= 0x3041 && code <= 0x3096 ? String.fromCharCode(code + 0x60) : char;
  }).join("");
  const audio = new Map();
  for (const group of Object.values(groups)) {
    group.rows = group.rows.map(([name, cells]) => ({
      name, cells: cells.split(" ").map(token => {
        if (token === "-") return null;
        const [kana, romaji] = token.split("/");
        const spoken = {"を":"オ","ぢ":"ジ","づ":"ズ"}[kana] || katakana(kana);
        audio.set(kana, spoken);
        return {kana, romaji};
      })
    }));
    group.cards = group.rows.flatMap(row => row.cells.filter(Boolean));
  }
  for (const rule of rules) {
    for (const [label, reading] of rule.words) audio.set(label, katakana(reading));
  }
  window.KANA_AUDIO = Array.from(audio);

  const mix = list => {
    const shuffled = list.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };
  const soundIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg>';

  window.renderKana = (el, play, close) => {
    const root = document.createElement("section");
    root.className = "kt-kana";
    el.replaceChildren(root);
    let groupKey = "basic";
    let script = "hira";
    let selected = null;
    let quiz = null;
    const label = text => script === "kata" ? katakana(text) : text;
    const groupName = () => groupKey === "rules" ? "声音规则" : groups[groupKey].name;
    const filterButton = (action, value, text, on) =>
      '<button type="button" data-act="'+action+'" data-value="'+value+'" aria-pressed="'+on+'">'+text+'</button>';

    function studyGrid() {
      const group = groups[groupKey];
      const heads = groupKey === "glide" ? ["ya","yu","yo"] : ["a","i","u","e","o"];
      const detail = !selected ? "" : '<aside class="kk-detail"><strong lang="ja">'+label(selected.kana)+'</strong><div><b>'+selected.romaji+'</b><small>'+ (special[selected.kana] || (groupKey === "glide" ? "两个假名合读一拍。" : "跟着示范，均匀地读一拍。"))+'</small></div><button type="button" data-act="repeat" aria-label="再听一次">'+soundIcon+'</button></aside>';
      const rows = group.rows.map(row => '<tr><th scope="row" lang="ja">'+label(row.name)+'</th>'+row.cells.map(card =>
        card ? '<td><button type="button" class="kk-card" data-act="card" data-value="'+card.kana+'" aria-pressed="'+(selected === card)+'" aria-label="'+label(card.kana)+'，'+card.romaji+'，播放"><b lang="ja">'+label(card.kana)+'</b><small>'+card.romaji+'</small></button></td>' : '<td class="kk-empty">·</td>'
      ).join("")+'</tr>').join("");
      return '<p class="kk-note">'+group.note+'</p>'+detail+'<table class="kk-grid"><thead><tr><th scope="col">行</th>'+heads.map(head=>'<th scope="col">'+head+'</th>').join("")+'</tr></thead><tbody>'+rows+'</tbody></table>';
    }

    function rhythmCards() {
      return '<p class="kk-note">看着「・」轻敲每一拍，再对照听同一组的两个词。</p><div class="kk-rules">'+rules.map(rule =>
        '<article class="kk-rule"><h3><span lang="ja">'+rule.symbol+'</span>'+rule.name+'</h3><p>'+rule.hint+'</p><div>'+rule.words.map(([word,, beats, meaning]) =>
          '<button type="button" data-act="word" data-value="'+word+'">'+soundIcon+'<span><b lang="ja">'+word+'</b><small lang="ja">'+beats+'</small><small>'+meaning+'</small></span></button>'
        ).join("")+'</div></article>'
      ).join("")+'</div>';
    }

    function makeQuiz() {
      let deck;
      if (groupKey === "rules") {
        const words = rules.flatMap(rule => rule.words.map(word => ({word,rule})));
        deck = mix(words).slice(0,6).map(({word,rule}) => ({
          target: word[0], display: word[0], choices: mix(rule.words.map(w=>({key:w[0],display:w[0]}))),
          detail:word[2]+'，'+word[3]+'。'+rule.hint
        }));
      } else {
        const pool = groups[groupKey].cards;
        deck = mix(pool).slice(0,6).map(target => {
          const used = new Set([target.romaji]);
          const distractors = [];
          for (const item of mix(pool)) {
            if (used.has(item.romaji)) continue;
            used.add(item.romaji);
            distractors.push(item);
            if (distractors.length === 2) break;
          }
          return {target:target.kana, display:label(target.kana), detail:'罗马字读音 '+target.romaji+'。'+(special[target.kana]||''),
            choices: mix([target,...distractors]).map(item=>({key:item.kana,display:label(item.kana)}))};
        });
      }
      quiz = {deck, cursor:0, picked:null, correct:0, misses:[]};
    }

    function quizPanel() {
      if (quiz.cursor >= quiz.deck.length) {
        const missed = quiz.misses.map(q=>'<button type="button" data-act="word" data-value="'+q.target+'">'+soundIcon+'<b lang="ja">'+q.display+'</b></button>').join("");
        return '<section class="kk-test"><p class="kk-context">'+groupName()+' · 听辨结果</p><h3>听对了 '+quiz.correct+' / '+quiz.deck.length+' 题</h3>'+(missed?'<p>点一下刚才听错的音，再跟读一次。</p><div class="kk-misses">'+missed+'</div>':'<p>这一组全部听对了。</p>')+'<div class="kk-actions"><button type="button" class="kk-primary" data-act="quiz">再练一组</button><button type="button" data-act="study">返回学习</button></div></section>';
      }
      const q = quiz.deck[quiz.cursor];
      const answered = quiz.picked !== null;
      const choices = q.choices.map(item => {
        const state = !answered ? "" : item.key === q.target ? " kk-right" : item.key === quiz.picked ? " kk-wrong" : "";
        return '<button type="button" lang="ja" data-act="answer" data-value="'+item.key+'" class="'+state+'"'+(answered?' disabled':'')+'>'+item.display+'</button>';
      }).join("");
      const feedback = !answered ? "" : '<div class="kk-feedback" role="status"><b>'+ (quiz.picked === q.target ? "听对了。" : "这次听到的是「"+q.display+"」。")+'</b> '+q.detail+'</div><button type="button" class="kk-primary" data-act="next">'+(quiz.cursor+1 === quiz.deck.length?'查看结果':'下一题')+'</button>';
      return '<section class="kk-test"><p class="kk-context">'+groupName()+' · 第 '+(quiz.cursor+1)+' / '+quiz.deck.length+' 题</p><h3>你听到了哪一个？</h3><button type="button" class="kk-listen" data-act="hear">'+soundIcon+'重听发音</button><div class="kk-options">'+choices+'</div>'+feedback+'</section>';
    }

    function render() {
      const nav = Object.entries(groups).map(([key,group])=>filterButton("group",key,group.name,key===groupKey)).join("")+filterButton("group","rules","声音规则",groupKey==="rules");
      const scripts = groupKey === "rules" ? "" : '<div class="kk-switch" aria-label="选择假名书体">'+filterButton("script","hira","平假名",script==="hira")+filterButton("script","kata","片假名",script==="kata")+'</div>';
      root.innerHTML = '<header class="kk-head"><div><p class="kk-context" lang="ja">かなの練習</p><h2>五十音练习室</h2></div><button type="button" class="kk-back" data-act="close">返回手帖</button></header><div class="kk-filters" aria-label="学习内容">'+nav+'</div><div class="kk-bar">'+scripts+'<button type="button" class="'+(quiz?'kk-back':'kk-primary')+'" data-act="'+(quiz?'study':'quiz')+'">'+(quiz?'返回学习':'开始听辨')+'</button></div>'+(quiz?quizPanel():groupKey==="rules"?rhythmCards():studyGrid());
    }

    function hearCurrent() {
      play(quiz.deck[quiz.cursor].target);
    }

    root.addEventListener("click", event => {
      const button = event.target.closest("button[data-act]");
      if (!button || !root.contains(button) || button.disabled) return;
      const action = button.dataset.act;
      const value = button.dataset.value;
      if (action === "close") { close(); return; }
      if (action === "word") { play(value); return; }
      if (action === "repeat" && selected) { play(selected.kana); return; }
      if (action === "hear" && quiz) { hearCurrent(); return; }
      if (action === "group" || action === "script") {
        if (action === "group") groupKey = value;
        else script = value;
        selected = null;
        quiz = null;
      } else if (action === "study") {
        quiz = null;
      } else if (action === "quiz") {
        makeQuiz();
        hearCurrent();
      } else if (action === "answer" && quiz && quiz.picked === null) {
        const q = quiz.deck[quiz.cursor];
        quiz.picked = value;
        if (value === q.target) quiz.correct++;
        else quiz.misses.push(q);
      } else if (action === "next" && quiz && quiz.picked !== null) {
        quiz.cursor++;
        quiz.picked = null;
        if (quiz.cursor < quiz.deck.length) hearCurrent();
      } else if (action === "card") {
        selected = groups[groupKey].cards.find(card=>card.kana === value);
        play(value);
      } else return;
      render();
      if (action === "card" || action === "group" || action === "script") {
        root.querySelector('[data-act="'+action+'"][data-value="'+value+'"]')?.focus({preventScroll:true});
      } else if (action === "answer") {
        root.querySelector('[data-act="next"]')?.focus({preventScroll:true});
      } else if (action === "quiz" || action === "next") {
        (root.querySelector('[data-act="hear"]') || root.querySelector('.kk-test [data-act="quiz"]'))?.focus({preventScroll:true});
      }
    });
    render();
  };
})();
