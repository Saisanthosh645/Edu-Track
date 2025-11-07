// Simple QR scanner using getUserMedia and jsQR
// Requires: <script src="https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js"></script>

const video = document.getElementById('video');
const scanBtn = document.getElementById('scanBtn');
const resultEl = document.getElementById('result');
const attendanceEl = document.getElementById('attendance');

// Mock students database (IDs map to real names)
const students = {
    'STU001': { name: 'Santhosh', attendance: 0 },
    'STU002': { name: 'Priya', attendance: 0 },
    'STU003': { name: 'Rahul', attendance: 0 },
    'STU004': { name: 'Asha', attendance: 0 },
    'STU005': { name: 'Meera', attendance: 0 },
    'STU006': { name: 'Vikram', attendance: 0 },
    'STU007': { name: 'Anu', attendance: 0 }
};

// Broadcast channel for live sync (fallback to localStorage events if not supported)
const BC_NAME = 'edutrack-presence';
let broadcaster = null;
if ('BroadcastChannel' in window) {
    broadcaster = new BroadcastChannel(BC_NAME);
} else {
    broadcaster = {
        postMessage: (msg) => { localStorage.setItem(BC_NAME, JSON.stringify({v:Date.now(), m:msg})); }
    };
    window.addEventListener('storage', (e) => {
        if (e.key === BC_NAME && e.newValue) {
            try{ const payload = JSON.parse(e.newValue); /* ignored here */ } catch(e){}
        }
    });
}

let stream = null;
let scanning = false;

function updateAttendanceText() {
    const marked = Object.values(students).filter(s => s.attendance > 0).length;
    attendanceEl.textContent = `${marked} students marked`;
}

async function startCamera() {
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.srcObject = stream;
        await video.play();
        scanning = true;
        scanLoop();
        scanBtn.textContent = 'Stop Scanning';
    } catch (err) {
        console.error('Camera error', err);
        resultEl.textContent = 'Camera access denied or unavailable.';
    }
}

function stopCamera() {
    scanning = false;
    if (stream) {
        stream.getTracks().forEach(t => t.stop());
        stream = null;
    }
    video.pause();
    video.srcObject = null;
    scanBtn.textContent = 'Scan QR Code';
}

function scanLoop() {
    if (!scanning) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = video.videoWidth || 300;
    canvas.height = video.videoHeight || 200;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });
    if (code) {
        const text = String(code.data || '').trim();

        // Basic heuristics to avoid false positives:
        // 1) require reasonable QR bounding-box area relative to frame
        // 2) accept only known ID pattern (STU###) or an exact/contains match of a known name
        function polygonArea(points){
            // shoelace formula for polygon area
            let area = 0;
            for (let i=0;i<points.length;i++){
                const j=(i+1)%points.length;
                area += points[i].x*points[j].y - points[j].x*points[i].y;
            }
            return Math.abs(area)/2;
        }

        let accept = false;
        try{
            const loc = code.location;
            if (loc && loc.topLeftCorner && loc.topRightCorner && loc.bottomRightCorner && loc.bottomLeftCorner){
                const pts = [loc.topLeftCorner, loc.topRightCorner, loc.bottomRightCorner, loc.bottomLeftCorner];
                const area = polygonArea(pts);
                const frameArea = canvas.width * canvas.height;
                const rel = area / Math.max(frameArea,1);
                // require QR box to occupy at least ~0.2% of the frame to avoid tiny text matches
                if (rel >= 0.002) accept = true;
            } else {
                // no location info, be conservative
                accept = false;
            }
        } catch(e){ accept = false; }

        // Validate payload only if area heuristic passed
        if (accept){
            resultEl.textContent = `Scanned: ${text}`;
            const idMatch = /^STU\d{3}$/i.test(text);
            const nameMatch = Object.values(students).some(s => new RegExp(s.name, 'i').test(text));

            if (idMatch){
                const key = text.toUpperCase();
                if (students[key]){
                    students[key].attendance += 1;
                    const name = students[key].name;
                    showIndicator('success');
                    resultEl.textContent = ` — ${name} is present today.`;
                    updateAttendanceText();
                    // broadcast presence
                    try{ broadcaster.postMessage({ type:'mark-present', id: key, name }); } catch(e){}
                    // also write a short-lived localStorage event for broader compatibility
                    try{ localStorage.setItem('edutrack-last-mark', JSON.stringify({ ts: Date.now(), type: 'mark-present', id: key, name })); } catch(e){}
                } else {
                    // ID not in DB
                    showIndicator('error');
                    resultEl.textContent += ' — Unknown student ID.';
                }
            } else if (nameMatch){
                // find matching entry (first match)
                const entry = Object.values(students).find(s => new RegExp(s.name, 'i').test(text));
                if (entry){
                    entry.attendance += 1;
                    showIndicator('success');
                    resultEl.textContent = ` — ${entry.name} is present today.`;
                    updateAttendanceText();
                    try{ broadcaster.postMessage({ type:'mark-present', id: null, name: entry.name }); } catch(e){}
                    try{ localStorage.setItem('edutrack-last-mark', JSON.stringify({ ts: Date.now(), type: 'mark-present', id: null, name: entry.name })); } catch(e){}
                } else {
                    showIndicator('error');
                    resultEl.textContent += ' — Name not in DB.';
                }
            } else {
                showIndicator('error');
                resultEl.textContent += ' — Not a recognized attendance QR.';
            }
        } else {
            // ignore as likely small/false detection; continue scanning silently
            requestAnimationFrame(scanLoop);
            return;
        }
        // brief pause to avoid duplicate reads
        setTimeout(() => {
            if (scanning) requestAnimationFrame(scanLoop);
        }, 1200);
    } else {
        requestAnimationFrame(scanLoop);
    }
}

// Visual indicator helper
const scanIndicator = document.getElementById('scanIndicator');
function showIndicator(type){
    if (!scanIndicator) return;
    scanIndicator.classList.remove('success','error','show');
    if (type === 'success'){
        scanIndicator.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 6L9 17l-5-5" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        `;
        scanIndicator.classList.add('success','show');
    } else {
        scanIndicator.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18 6L6 18M6 6l12 12" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        `;
        scanIndicator.classList.add('error','show');
    }
    // hide after 1.2s
    setTimeout(()=>{ scanIndicator.classList.remove('show'); }, 1200);
}

// Test QR generator: uses QRious (included from CDN) if available
function generateTestQR(text = 'STU001'){
    const holder = document.getElementById('qrHolder');
    const download = document.getElementById('downloadQr');
    holder.innerHTML = '';
    if (window.QRious){
        const qr = new QRious({
            value: text,
            size: 220,
            level: 'H'
        });
        const img = document.createElement('img');
        img.src = qr.toDataURL();
        img.alt = `QR: ${text}`;
        img.style.borderRadius = '8px';
        holder.appendChild(img);
        // prepare download link
        download.href = qr.toDataURL('image/png');
        download.style.display = 'inline-block';
    } else {
        holder.textContent = 'QR generator not available (CDN blocked).';
        download.style.display = 'none';
    }
}

// wire up generate button
document.getElementById('genQrBtn')?.addEventListener('click', () => generateTestQR('STU001'));

scanBtn?.addEventListener('click', () => {
    if (!scanning) startCamera();
    else stopCamera();
});

updateAttendanceText();
