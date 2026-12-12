// Index only explicitly annotated uses. A character inside an unrelated word is never an example.
window.WordExamples=(()=>{
  let catalog=null;
  function examples(){
    if(catalog)return catalog;
    const byWord=new Map(),byClip=new Map();
    const add=(word,sample)=>{
      const key=wordMemory.identify(word),list=byWord.get(key)||[];
      if(!list.some(s=>s.clip===sample.clip))list.push(sample);
      byWord.set(key,list);byClip.set(sample.clip,sample);
    };
    for(const l of LESSONS){
      if(window.ShortCourses)for(const n of [l.id*2-1,l.id*2]){
        const seg=ShortCourses.segment(n);
        seg.turns.forEach((t,index)=>{
          const sample={jp:t.jp,zh:t.zh,n,id:l.id,clip:t.sound.bank.key,bank:t.sound.bank};
          for(const e of CourseVocab.entries(seg,index))add(e.word,sample);
        });
      }
      for(const task of WORD_TASKS[l.id]){
        for(const t of task.turns)add(t.word,{jp:t.line.full,zh:t.zh,id:l.id,clip:t.clip,
          bank:{name:'errands',id:l.id,key:t.clip}});
      }
      l.dialogue.forEach((row,i)=>{
        const sample={jp:row[1],zh:row[3],id:l.id,clip:'main-'+l.id+'-'+i,bank:{name:'scene',id:l.id,key:row[1]}};
        for(const word of LINE_GLOSS[l.id][i])add(word,sample);
      });
    }
    return catalog={byWord,byClip};
  }
  function detail(word,id){
    const matches=examples().byWord.get(wordMemory.identify(word));
    if(!matches?.length)return '';
    const local=matches.filter(s=>s.id===id),items=local.length?local:matches;
    return '<details class="word-examples"><summary>听听这个词在对话里怎么用</summary>'+
      items.slice(0,2).map(s=>'<div><p lang="ja">'+E(s.jp)+'</p><p>'+E(s.zh)+'</p>'+
        btn('word-example',(s.n?'听第 '+pad(s.n):'听教材第 '+pad(s.id))+' 课原句','audio-btn','volume','data-value="'+E(s.clip)+'"')+'</div>').join('')+'</details>';
  }
  function play(clip){const s=examples().byClip.get(clip);if(s)playText(s.jp,1,s.bank);}
  return {detail,play};
})();
