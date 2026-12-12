// The marked form can differ from the textbook headword when a verb is conjugated.
(() => {
  const fold = s => s.normalize('NFKC').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const split = s => {
    const m = /^([^【】]*)【([^【】]+)】([^【】]*)$/u.exec(s);
    if (!m) throw new Error('Missing target in '+s);
    return {before:m[1], focus:m[2], after:m[3], full:m[1]+m[2]+m[3]};
  };
  const tasks = {};
  for (const [id, pairs] of Object.entries(window.WORD_ERRANDS)) {
    tasks[id] = pairs.map(([title, script, decision], index) => {
      const turns = script.map(([jp, kana, zh, head], n) => {
        const line=split(jp), phonetic=split(kana);
        const candidates=window.VOCAB[id].filter(w=>w[0]===(head||line.focus));
        const word=candidates.find(w=>fold(w[1])===fold(phonetic.focus)) || candidates[0];
        if (!word) throw new Error('第 '+id+' 课没有词条 '+(head||line.focus));
        return {line,phonetic,zh,word,clip:'task-'+id+'-'+(index+1)+'-'+(n+1)};
      });
      return {title,turns,decision};
    });
  }
  window.WORD_TASKS = tasks;
})();
