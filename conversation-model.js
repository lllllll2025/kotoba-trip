// Stable clip keys let current dialogue grow without changing the meaning of old save cursors.
window.MORE_TALK = {};
window.addStoryTalk = (id, script) => {
  window.MORE_TALK[id] = script.trim().split(/\n\s*\n/u).map(block => {
    const rows=block.trim().split('\n').map(raw=>{
      const [speaker,jp,kana,zh]=raw.trim().split('|');
      if(!['Y','N'].includes(speaker)||!jp||!kana||!zh)throw Error('Invalid dialogue in lesson '+id);
      return [speaker==='Y'?'you':'npc',jp,kana,zh];
    });
    if(rows.length!==5||rows[3][0]!=='you'||rows[4][0]!=='npc')throw Error('Invalid conversation in lesson '+id);
    return {main:rows.slice(0,3),ask:rows.slice(3)};
  });
};
window.StoryTalk=(()=>{
  function media(id,row,name,key){return {row,bank:{name,id,key}};}
  function compose(id,index,echo,asked){
    const scene=STORY_CHAPTERS[id].scenes[index],extra=MORE_TALK[id][index];
    const turns=scene.lines.map((row,i)=>media(id,row,'story','line-'+index+'-'+i));
    const memory=STORY_KEEPSAKES[id];
    if(echo&&memory?.scene===index)memory.lines.forEach((row,i)=>turns.push(media(id,row,'story','memory-'+i)));
    // The original lines and any previously saved memory lines keep their indices.
    extra.main.forEach((row,i)=>turns.push(media(id,row,'talk','main-'+index+'-'+i)));
    const questionAt=turns.length;
    if(asked)extra.ask.forEach((row,i)=>turns.push(media(id,row,'talk','ask-'+index+'-'+i)));
    return {...scene,turns,lines:turns.map(t=>t.row),questionAt,question:extra.ask[0]};
  }
  return {compose};
})();
