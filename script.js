// Modern Todo script: no inline onclicks, event delegation, filters, edit-in-place, clear completed
// DOM refs will be initialized inside DOMContentLoaded to avoid timing issues
let taskInput, addBtn, taskList, taskCount, clearBtn, clearCompletedBtn, filterButtons, currentDay, footerYear;
let tasks = [];
let filter = 'all'; // all | active | completed

function loadTasks(){
    try{ tasks = JSON.parse(localStorage.getItem('tasks')) || []; }catch(e){ tasks = []; }
}

// Ensure older tasks have createdAt timestamp
function normalizeTasks(){
    const now = Date.now();
    tasks = tasks.map(t => {
        if (!t.createdAt) return Object.assign({}, t, { createdAt: now });
        return t;
    });
}

function saveTasks(){
    localStorage.setItem('tasks', JSON.stringify(tasks));
}

function uid(){ return Date.now() + Math.floor(Math.random()*1000); }

function addTask(){
    const text = (taskInput && taskInput.value || '').trim();
    if (!text) return;
    const t = { id: uid(), text, completed:false, createdAt: Date.now() };
    tasks.unshift(t);
    saveTasks();
    renderTasks();
    if (taskInput){ taskInput.value = ''; taskInput.focus(); }
}

function toggleTask(id){
    tasks = tasks.map(t => t.id == id ? Object.assign({}, t, {completed: !t.completed}) : t);
    saveTasks(); renderTasks();
}

function deleteTask(id){
    // animate removal if element present
    const el = document.querySelector(`[data-id="${id}"]`);
    if (el){ el.classList.add('removing'); setTimeout(()=>{
        tasks = tasks.filter(t => t.id != id); saveTasks(); renderTasks();
    }, 220); }
    else { tasks = tasks.filter(t => t.id != id); saveTasks(); renderTasks(); }
}

function clearCompleted(){
    tasks = tasks.filter(t => !t.completed); saveTasks(); renderTasks();
}

function clearAll(){
    if (!confirm('Clear all tasks?')) return; tasks = []; saveTasks(); renderTasks();
}

function startEdit(li, id){
    const span = li.querySelector('.task-text');
    if (!span) return;
    const current = span.textContent || '';
    span.classList.add('editing');
    const inp = document.createElement('input');
    inp.type = 'text'; inp.className = 'edit-input'; inp.value = current;
    li.insertBefore(inp, span);
    inp.focus();

    function finish(save){
        if (save){ const val = inp.value.trim(); if (val){ tasks = tasks.map(t => t.id == id ? Object.assign({}, t, {text: val}) : t); saveTasks(); }}
        inp.remove(); span.classList.remove('editing'); renderTasks();
    }

    inp.addEventListener('keydown', (e)=>{
        if (e.key === 'Enter') finish(true);
        if (e.key === 'Escape') finish(false);
    });
    inp.addEventListener('blur', ()=> finish(true));
}

function setFilter(f){
    filter = f; filterButtons.forEach(b=>b.classList.toggle('active', b.dataset.filter===f)); renderTasks();
}

function renderTasks(){
    if (!taskList) return;
    taskList.innerHTML = '';
    const list = tasks.filter(t => filter==='all' ? true : (filter==='active' ? !t.completed : t.completed));
    if (list.length === 0){
        const empty = document.createElement('div'); empty.className='empty-state'; empty.textContent = 'No tasks here — add something!'; taskList.appendChild(empty);
    } else {
        list.forEach(t => {
            const li = document.createElement('li'); li.className = 'task-item' + (t.completed ? ' completed' : ''); li.dataset.id = t.id;

            const left = document.createElement('div'); left.style.display='flex'; left.style.alignItems='center';
            const chk = document.createElement('button'); chk.className='complete-btn' + (t.completed ? ' done' : ''); chk.setAttribute('aria-label','Toggle complete'); chk.innerHTML = t.completed ? '↩️' : '✓';
            const span = document.createElement('span'); span.className='task-text'; span.textContent = t.text; span.tabIndex = 0;

            // show creation day/date next to task
            const dateEl = document.createElement('small');
            dateEl.className = 'task-date';
            try{
                const d = new Date(t.createdAt || Date.now());
                dateEl.textContent = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
            }catch(e){ dateEl.textContent = ''; }

            left.appendChild(chk); left.appendChild(span); left.appendChild(dateEl);

            const actions = document.createElement('div'); actions.className='task-actions';
            const del = document.createElement('button'); del.className='delete-btn'; del.setAttribute('aria-label','Delete'); del.textContent='🗑️';
            actions.appendChild(del);

            li.appendChild(left); li.appendChild(actions);
            taskList.appendChild(li);
        });
    }
    updateTaskCount();
}

function updateTaskCount(){
    if (!taskCount) return; const remaining = tasks.filter(t=>!t.completed).length; taskCount.textContent = `${remaining} ${remaining===1? 'task' : 'tasks'} remaining`;
}

function updateDay(){
    try{
        const now = new Date();
        const opts = { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' };
        const txt = now.toLocaleDateString(undefined, opts);
        if (currentDay) currentDay.textContent = txt;
    }catch(e){ /* ignore */ }
}

document.addEventListener('DOMContentLoaded', ()=>{
    // initialize DOM refs
    taskInput = document.getElementById('taskInput');
    addBtn = document.getElementById('addBtn');
    taskList = document.getElementById('taskList');
    taskCount = document.getElementById('taskCount');
    clearBtn = document.getElementById('clearBtn');
    clearCompletedBtn = document.getElementById('clearCompletedBtn');
    filterButtons = document.querySelectorAll('.filter-btn');

    // Direct listeners (more reliable than relying only on delegation)
    if (addBtn) addBtn.addEventListener('click', addTask);
    if (clearCompletedBtn) clearCompletedBtn.addEventListener('click', clearCompleted);
    if (clearBtn) clearBtn.addEventListener('click', clearAll);
    // Attach filters freshly
    filterButtons.forEach(b => b.addEventListener('click', (ev)=>{ const f = b.getAttribute('data-filter'); setFilter(f); }));

    // Event delegation for task list and fallback button handling
    document.addEventListener('click', (e)=>{
        const target = e.target;
        if (!target) return;
        // normalize: if user clicked inside a button (e.g. emoji/text), find nearest button element
        const btn = (target.closest && target.closest('button')) || null;
        if (btn){
            if (btn.classList.contains('filter-btn')){ setFilter(btn.getAttribute('data-filter')); return; }
            if (btn === addBtn){ addTask(); return; }
            if (btn === clearBtn){ clearAll(); return; }
            if (btn === clearCompletedBtn){ clearCompleted(); return; }
            // task action buttons
            const li = (btn.closest && btn.closest('.task-item')) || null;
            if (li){ const id = li.dataset.id; if (btn.classList.contains('complete-btn')){ toggleTask(id); return; } if (btn.classList.contains('delete-btn')){ deleteTask(id); return; } }
        }
    });

    // double click or Enter to edit
    taskList && taskList.addEventListener('dblclick', (e)=>{
        const t = e.target; const li = t.closest && t.closest('.task-item'); if (!li) return; const id = li.dataset.id; startEdit(li, id);
    });

    // keyboard support: Enter in input
    taskInput && taskInput.addEventListener('keydown', (e)=>{ if (e.key === 'Enter') addTask(); });

    // init
    loadTasks(); normalizeTasks(); saveTasks(); renderTasks();
    // update day display
    currentDay = document.getElementById('currentDay');
    updateDay();
    // footer year
    footerYear = document.getElementById('footerYear');
    if (footerYear) footerYear.textContent = String(new Date().getFullYear());
});
