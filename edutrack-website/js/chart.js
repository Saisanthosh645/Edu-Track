// Dashboard charts and table: render attendance charts and build students table
document.addEventListener('DOMContentLoaded', () => {
    // Lightweight AOS start (only if included)
    if (window.AOS) AOS.init({ duration: 600, once: true, disable: () => window.innerWidth < 768 });

    if (!window.Chart) return; // Chart.js is required

    // Example enriched student dataset
    const students = [
        { id: 'STU001', name: 'Santhosh', pct: 92 },
        { id: 'STU002', name: 'Priya', pct: 75 },
        { id: 'STU003', name: 'Rahul', pct: 68 },
        { id: 'STU004', name: 'Asha', pct: 85 },
        { id: 'STU005', name: 'Meera', pct: 54 },
        { id: 'STU006', name: 'Vikram', pct: 77 },
        { id: 'STU007', name: 'Anu', pct: 91 },
        { id: 'STU008', name: 'Karthik', pct: 62 },
        { id: 'STU009', name: 'Ramesh', pct: 48 },
        { id: 'STU010', name: 'Sneha', pct: 83 },
        { id: 'STU011', name: 'Deepa', pct: 71 },
        { id: 'STU012', name: 'Mohan', pct: 95 }
    ];
    // add live state
    students.forEach(s => s.presentToday = false);

    // Categorize function
    function statusFor(pct){
        if (pct >= 85) return { key: 'good', label: 'Good', cls: 'status-good' };
        if (pct >= 70) return { key: 'moderate', label: 'Moderate', cls: 'status-moderate' };
        if (pct >= 50) return { key: 'bad', label: 'Bad', cls: 'status-bad' };
        return { key: 'critical', label: 'Critical', cls: 'status-critical' };
    }

    // Populate counts and table
    const total = students.length;
    const counts = { good:0, moderate:0, bad:0, critical:0 };
    const tbody = document.querySelector('#studentsTable tbody');
    if (tbody){
        // sort by pct ascending to show most at-risk first
        students.slice().sort((a,b)=>a.pct-b.pct).forEach(s => {
            const st = statusFor(s.pct);
            counts[st.key]++;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${s.name}</td>
                <td>${s.pct}%</td>
                <td><span class="status-badge ${st.cls}">${st.label}</span></td>
                <td class="present-col">${s.presentToday ? '<strong>Present</strong>' : ''}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    // Update summary cards
    document.getElementById('totalStudents') && (document.getElementById('totalStudents').textContent = String(total));
    document.getElementById('countGood') && (document.getElementById('countGood').textContent = String(counts.good));
    document.getElementById('countModerate') && (document.getElementById('countModerate').textContent = String(counts.moderate));
    document.getElementById('countAtRisk') && (document.getElementById('countAtRisk').textContent = String(counts.bad + counts.critical));
    // markedToday count
    const markedCount = students.filter(s=>s.presentToday).length;
    document.getElementById('markedToday') && (document.getElementById('markedToday').textContent = String(markedCount));

    // Colors mapping by status for bars
    function colorForStatus(key){
        switch(key){
            case 'good': return 'rgba(34,197,94,0.9)';
            case 'moderate': return 'rgba(245,158,11,0.9)';
            case 'bad': return 'rgba(239,68,68,0.9)';
            case 'critical': return 'rgba(124,58,237,0.9)';
            default: return 'rgba(99,102,241,0.9)';
        }
    }

    // Bar chart: attendance per student
    const barCtx = document.getElementById('attendanceBar');
    if (barCtx){
        const labels = students.map(s => s.name);
        const data = students.map(s => s.pct);
        const bg = students.map(s => colorForStatus(statusFor(s.pct).key));
        new Chart(barCtx, {
            type: 'bar',
            data: { labels, datasets: [{ label:'Attendance %', data, backgroundColor: bg, borderColor: bg.map(c=>c.replace('0.9','1')), borderWidth:1 }] },
            options: {
                responsive: true,
                scales: { y: { beginAtZero:true, max:100 } },
                plugins: { legend: { display:false }, tooltip: { callbacks: { label: ctx => `${ctx.formattedValue}%` } } }
            }
        });
    }

    // Small trend chart (sparkline) showing average attendance over an arbitrary 6-day week
    const trendCtx = document.getElementById('attendanceTrend');
    if (trendCtx){
        const avgSeries = [78,80,79,81,82,80];
        new Chart(trendCtx, {
            type: 'line',
            data: { labels: ['Mon','Tue','Wed','Thu','Fri','Sat'], datasets: [{ data: avgSeries, fill:true, backgroundColor:'rgba(99,102,241,0.12)', borderColor:'rgba(99,102,241,0.95)', tension:0.35, pointRadius:2 }] },
            options: { responsive:true, plugins:{ legend:{ display:false } }, scales:{ x:{ display:true }, y:{ display:false, suggestedMin:60, suggestedMax:100 } } }
        });
    }

    // Pie chart of categories (optional: inject if needed)
    // Not added to DOM by default; could be mounted if desired.

    // Live updates: listen to BroadcastChannel or storage events
    const BC_NAME = 'edutrack-presence';
    function handlePresence(msg){
        if (!msg || msg.type !== 'mark-present') return;
        const { id, name } = msg;
        let target = null;
        if (id) target = students.find(s => s.id === id);
        if (!target && name) target = students.find(s => new RegExp('^'+name+'$','i').test(s.name));
        if (target){
            target.presentToday = true;
            // update table row for this student
            const rows = Array.from(document.querySelectorAll('#studentsTable tbody tr'));
            for (const r of rows){
                if (r.children[0] && r.children[0].textContent.trim() === target.name){
                    r.querySelector('.present-col').innerHTML = '<strong>Present</strong>';
                    r.classList.add('highlight-present');
                }
            }
            // update markedToday count
            const mcount = students.filter(s=>s.presentToday).length;
            document.getElementById('markedToday') && (document.getElementById('markedToday').textContent = String(mcount));
        }
    }

    if ('BroadcastChannel' in window){
        try{
            const bc = new BroadcastChannel(BC_NAME);
            bc.addEventListener('message', e => handlePresence(e.data));
        } catch(e){}
    }
    // listen for demo localStorage 'edutrack-last-mark' writes for robust cross-tab delivery
    window.addEventListener('storage', (e) => {
        try{
            if (!e.key) return;
            if (e.key === BC_NAME && e.newValue){ const payload = JSON.parse(e.newValue); handlePresence(payload.m || payload); }
            if (e.key === 'edutrack-last-mark' && e.newValue){ const payload = JSON.parse(e.newValue); handlePresence(payload); }
        } catch(err) { /* ignore parse errors */ }
    });

    // Basic contact form fallback behavior (re-used)
    document.getElementById('contactForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        alert('Thank you! We will get back to you soon.');
    });
});