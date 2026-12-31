// Snapshot the controls shown in this tab, even if a second tab changes its defaults.
const selections=new WeakMap();
const storageKey=key=>'runaway.model.v1.'+key;
const auto=()=>({model:'auto',effort:'auto'});
const levels={low:'Low',medium:'Medium',high:'High',xhigh:'XHigh',max:'Max',ultra:'Ultra',auto:'Auto'};

export function modelPayload(catalog,providers){
  if(!catalog)return {};
  const choices={};
  for(const key of providers){
    const choice=selections.get(catalog[key]);
    if(choice && (choice.model!=='auto'||choice.effort!=='auto'))choices[key]=choice;
  }
  return Object.keys(choices).length?{choices}:{};
}

export function modelPicker(parent,key,name,options){
  const defaultId=Object.keys(options)[0];
  const modelInfo=id=>options[id==='auto'?defaultId:id];
  let choice=selections.get(options);
  if(!choice){
    choice=auto();
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey(key)));
      if(saved && (saved.model==='auto'||Object.hasOwn(options,saved.model)) &&
        (saved.effort==='auto'||modelInfo(saved.model)[1].includes(saved.effort))){
        choice={model:saved.model,effort:saved.effort};
      }
    }catch{}
  }
  const button=document.createElement('button');
  button.className='modelPicker';
  button.setAttribute('aria-haspopup','dialog');
  parent.append(button);
  function render(){
    selections.set(options,choice);
    const model=choice.model==='auto'?'Auto':modelInfo(choice.model)[0];
    button.textContent=model+(choice.effort==='auto'?'':' · '+levels[choice.effort]);
    button.setAttribute('aria-label',name+' 模型和推理强度，'+model+'，'+levels[choice.effort]);
  }
  render();
  button.onclick=()=>{
    const dialog=document.createElement('dialog');
    dialog.className='modelDialog';
    dialog.setAttribute('aria-label',name+' 设置');
    const title=document.createElement('h2');
    title.textContent=name;
    dialog.append(title);
    function field(text){
      const label=document.createElement('label');
      label.textContent=text;
      const el=document.createElement('select');
      label.append(el);dialog.append(label);
      return el;
    }
    const model=field('模型');
    model.add(new Option('Auto · '+options[defaultId][0],'auto'));
    for(const [id,[label]] of Object.entries(options))model.add(new Option(label,id));
    model.value=choice.model;
    const effort=field('推理强度');
    function refresh(preferred){
      effort.replaceChildren();
      const values=['auto',...modelInfo(model.value)[1]];
      for(const value of values)effort.add(new Option(levels[value],value));
      effort.value=values.includes(preferred)?preferred:'auto';
    }
    refresh(choice.effort);
    model.onchange=()=>refresh(effort.value);
    const help=document.createElement('p');
    help.textContent='Auto 使用推荐设置。可用模型以你的订阅为准，选择会保存在此浏览器。';
    const done=document.createElement('button');
    done.textContent='完成';
    done.onclick=()=>{
      choice={model:model.value,effort:effort.value};
      try{localStorage.setItem(storageKey(key),JSON.stringify(choice));}
      catch{document.getElementById('status').textContent='浏览器无法保存，选择仅对本页生效。';}
      render();dialog.close();
    };
    dialog.append(help,done);
    button.after(dialog);
    dialog.onclose=()=>dialog.remove();
    dialog.onclick=e=>{if(e.target===dialog && !dialog.matches(':hover'))dialog.close();};
    dialog.showModal();
  };
}
