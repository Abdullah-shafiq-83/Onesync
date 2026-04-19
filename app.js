// ---- THEME INITIALIZATION (EAGER) ----
// Prevents flicker by immediately applying theme
(function() {
    const savedTheme = localStorage.getItem('OneSync_theme') || 'light';
    if (savedTheme === 'dark') {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
})();

document.addEventListener('DOMContentLoaded', () => {

    // ---- THEME SWITCHER ----
    const themeBtn = document.getElementById('theme-switch-btn');
    if (themeBtn) {
        const updateThemeIcon = () => {
             if(document.documentElement.classList.contains('dark')) {
                 themeBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
             } else {
                 themeBtn.innerHTML = '<i class="fa-solid fa-sun" style="color: #f39c12;"></i>';
             }
        };
        updateThemeIcon();

        themeBtn.addEventListener('click', () => {
            document.documentElement.classList.toggle('dark');
            const isDark = document.documentElement.classList.contains('dark');
            // Strictly manually save theme via button; no system matchmedia
            localStorage.setItem('OneSync_theme', isDark ? 'dark' : 'light');
            updateThemeIcon();
        });
    }    // ---- SUPABASE INIT ----
    const supabaseUrl = 'https://objbmpkxffyyndayykcv.supabase.co';
    const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9iamJtcGt4ZmZ5eW5kYXl5a2N2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MzMxODksImV4cCI6MjA5MTQwOTE4OX0.1IW-UlHSD2Dc9tCwEfIPBkorgETEiMs9rGRQHLEDNPw';

    const db = window.supabase.createClient(supabaseUrl, supabaseKey);

    // ---- STATE MANAGEMENT ----
    const defaultState = {
        balance: 142580.42,
        savings: 12400.00,
        expenses: 3120.45,
        transactions: [
            { id: 1, title: "Apple Store Online", category: "Electronics", date: "Oct 24, 2023", amount: -1299.00, status: "COMPLETED", type: "expense" },
            { id: 2, title: "Delta Airlines", category: "Travel", date: "Oct 22, 2023", amount: -842.50, status: "COMPLETED", type: "expense" },
            { id: 3, title: "Stripe Payout", category: "Income", date: "Oct 20, 2023", amount: 8400.00, status: "PENDING", type: "income" },
            { id: 4, title: "Mortgage Payment", category: "Housing", date: "Oct 18, 2023", amount: -3100.00, status: "COMPLETED", type: "expense" },
            { id: 5, title: "Initial Bill Demo", category: "Food", date: "2 hours ago", amount: -700.00, status: "PENDING SPLIT", type: "split", splitDetails: [{ id: 1, amount: 233.33 }, { id: 2, amount: 233.33 }], payments: [] }
        ],
        friends: [
            { id: 1, name: "Amna", amount: 233.33, status: "owe-you" },
            { id: 2, name: "Bilal", amount: 233.33, status: "owe-you" },
            { id: 3, name: "Sarah Jenkins", amount: 0, status: "settled" }
        ],
        habits: { streak: 42, gymLogged: false, meditationLogged: false },
        budgets: [
            { id: 'food', name: 'Dining & Food', limit: 1200, colorClass: 'purple', icon: 'fa-utensils' },
            { id: 'lifestyle', name: 'Lifestyle', limit: 2000, colorClass: 'pink', icon: 'fa-bag-shopping' },
            { id: 'transport', name: 'Transport', limit: 500, colorClass: 'blue', icon: 'fa-car' },
            { id: 'wellness', name: 'Wellness', limit: 300, colorClass: 'dark-blue', icon: 'fa-dumbbell' }
        ],
        investments: [
            { name: "Crypto", icon: "fa-brands fa-bitcoin", colorClass: "blue-grad", value: 42400.00, trend: "+1.2%" },
            { name: "ETFs", icon: "fa-solid fa-chart-pie", colorClass: "purple-glass", value: 85200.00, trend: "+0.5%" },
            { name: "Real Estate", icon: "fa-solid fa-building", colorClass: "pink-glass", value: 125000.00, trend: "+4.1%" }
        ],
        monthlySpendingData: [40, 60, 30, 80, 50, 90, 70, 45, 85, 30, 60, 55],
        habitTracks: [
            { id: 'gym', name: 'Gym Session', target: 7, history: [] }
        ]
    };

    let state = JSON.parse(localStorage.getItem('OneSync_state_v5')) || defaultState;

    // Non-blocking cloud load pattern (Stale-While-Revalidate)
    db.from('app_state').select('data').eq('id', 'default_user').single().then(({ data, error }) => {
        if (data && data.data && Object.keys(data.data).length > 0) {
            state = data.data;
            renderApp(); // Re-hydrate DOM once cloud data resolves
        } else {
            db.from('app_state').upsert({ id: 'default_user', data: state });
        }
    }).catch(err => console.warn("Supabase fetch error, using local state.", err));

    // Shim new arrays
    if (!state.investments) state.investments = defaultState.investments;
    if (!state.monthlySpendingData) state.monthlySpendingData = defaultState.monthlySpendingData;
    if (!state.habitTracks) state.habitTracks = [
        { id: 'gym', name: 'Gym Session', target: 7, history: [] }
    ];

    function saveState() {
        localStorage.setItem('OneSync_state_v5', JSON.stringify(state));
        db.from('app_state').upsert({ id: 'default_user', data: state }).then(({ error }) => {
            if (error) console.error("Cloud sync error:", error);
        });
    }

    const formatMoney = (amount) => {
        const isNegative = amount < 0;
        const formatted = Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return isNegative ? `-$${formatted}` : `+$${formatted}`;
    };

    const calculateBudgets = () => {
        const spent = { food: 0, lifestyle: 0, transport: 0, wellness: 0 };
        state.transactions.forEach(tx => {
            if (tx.amount < 0) {
                let amt = Math.abs(tx.amount);
                if (tx.category === 'Food') spent.food += amt;
                else if (tx.category === 'Travel') spent.transport += amt;
                else if (tx.category === 'Wellness') spent.wellness += amt;
                else spent.lifestyle += amt;
            }
        });
        return state.budgets.map(b => {
            let s = spent[b.id] || 0;
            if (s === 0) {
                if (b.id === 'food') s = 860;
                if (b.id === 'lifestyle') s = 1900;
                if (b.id === 'transport') s = 225;
                if (b.id === 'wellness') s = 36;
            }
            const perc = Math.min(100, Math.round((s / b.limit) * 100));
            return { ...b, spent: s, percentage: perc };
        });
    }

    const renderApp = () => {
        // Dashboard Values
        const homeBal = document.getElementById('home-balance-val');
        const finBal = document.getElementById('finance-balance-val');
        const expBal = document.getElementById('home-expenses-val');

        if (homeBal) homeBal.textContent = formatMoney(state.balance).replace('+', '');
        if (finBal) finBal.textContent = formatMoney(state.balance).replace('+', '');
        if (expBal) expBal.textContent = formatMoney(state.expenses).replace('+', '');

        // Transactions Table
        const txTbody = document.getElementById('tx-table-body');
        if (txTbody) {
            txTbody.innerHTML = state.transactions.map(tx => {
                if (tx.type === 'log') {
                    return `
                  <tr>
                    <td><div class="tx-desc"><div class="icon-circle mini bg-dark" style="color: #20c997; border-color: rgba(32,201,151,0.2);"><i class="fa-solid fa-check"></i></div> ${tx.title}</div></td>
                    <td>${tx.category}</td>
                    <td>${tx.date}</td>
                    <td><span class="status-badge green">${tx.status}</span></td>
                    <td class="amount neutral" style="font-size: 0.8rem; color: gray;">${tx.desc}</td>
                  </tr>
                  `;
                }
                const isNeg = tx.amount < 0;
                const statusColor = tx.status.includes('COMPLETED') ? 'cyan' : 'purple';
                const signClass = isNeg ? 'negative' : 'positive';
                let icon = 'fa-cart-shopping';
                if (tx.category === 'Travel') icon = 'fa-plane';
                if (tx.type === 'income') icon = 'fa-briefcase';
                if (tx.category === 'Housing') icon = 'fa-house';
                if (tx.category === 'Food') icon = 'fa-utensils';

                return `
              <tr>
                <td><div class="tx-desc"><div class="icon-circle mini bg-dark"><i class="fa-solid ${icon}"></i></div> ${tx.title}</div></td>
                <td>${tx.category}</td>
                <td>${tx.date}</td>
                <td><span class="status-badge ${statusColor}">${tx.status}</span></td>
                <td class="amount ${signClass}">${formatMoney(tx.amount)}</td>
              </tr>
              `;
            }).join('');
        }

        // Home Flux
        const fluxList = document.getElementById('home-flux-list');
        if (fluxList) {
            fluxList.innerHTML = state.transactions.slice(0, 3).map(tx => {
                if (tx.type === 'log') {
                    return `
                  <div class="flux-item">
                     <div class="icon-box green"><i class="fa-solid fa-check"></i></div>
                     <div class="details">
                       <h4>${tx.title}</h4>
                       <p>${tx.category} • ${tx.date}</p>
                     </div>
                     <div class="amount neutral" style="text-align: right;">
                       <span class="val" style="font-size: 0.75rem; color: gray;">${tx.desc.length > 20 ? tx.desc.substring(0, 20) + '...' : tx.desc}</span>
                       <span class="status" style="color: #20c997;">SETTLED</span>
                     </div>
                   </div>
                  `;
                }
                const isNeg = tx.amount < 0;
                const signClass = isNeg ? 'negative' : 'positive';
                let icon = 'fa-building-columns'; let iconClass = 'blue-grad';
                if (tx.category === 'Food') { icon = 'fa-utensils'; iconClass = 'dark-blue'; }
                else if (tx.amount > 0) { icon = 'fa-handshake'; iconClass = 'green'; }

                return `
              <div class="flux-item">
                 <div class="icon-box ${iconClass}"><i class="fa-solid ${icon}"></i></div>
                 <div class="details">
                   <h4>${tx.title}</h4>
                   <p>${tx.category} • ${tx.date}</p>
                 </div>
                 <div class="amount ${signClass}">
                   <span class="val">${formatMoney(tx.amount)}</span>
                   <span class="status">${tx.status}</span>
                 </div>
               </div>
              `;
            }).join('');
        }

        // Split Recent Activity
        const splitActivity = document.getElementById('split-activity-list');
        if (splitActivity) {
            const splits = state.transactions.filter(tx => tx.type === 'split');
            if (splits.length === 0) {
                splitActivity.innerHTML = "<p style='padding: 1rem; color: gray'>No recent split activity.</p>";
            } else {
                splitActivity.innerHTML = splits.map(tx => {
                    const isNeg = tx.amount < 0;
                    const signClass = isNeg ? 'negative' : 'positive';

                    const totalPaid = (tx.payments || []).reduce((sum, p) => sum + p.amount, 0);
                    const remaining = Math.max(0, Math.abs(tx.amount) - totalPaid);
                    const statusTxt = remaining <= 0 ? 'SETTLED' : 'PENDING SPLIT';
                    const statusColor = remaining <= 0 ? 'color: #20c997;' : '';

                    return `
                 <div class="activity-item">
                   <div class="icon-circle outline-purple"><i class="fa-solid fa-users"></i></div>
                   <div class="details">
                     <h4>${tx.title}</h4>
                     <p>${tx.category} • ${tx.date}</p>
                   </div>
                   <div class="amount ${signClass}">
                     <span class="val">€${Math.abs(tx.amount).toFixed(2)}</span>
                     <span class="status" style="${statusColor}">${statusTxt}</span>
                   </div>
                   <div class="item-actions">
                     ${remaining > 0 ? `<button class="icon-btn settle-quick-btn" data-id="${tx.id}" title="Cash Settle Pending" style="color: #20c997; border-color: rgba(32,201,151,0.3);"><i class="fa-solid fa-check"></i></button>` : ''}
                     <button class="icon-btn edit-split-btn" data-id="${tx.id}"><i class="fa-solid fa-pen"></i></button>
                     <button class="icon-btn delete-split-btn" data-id="${tx.id}"><i class="fa-solid fa-trash"></i></button>
                   </div>
                 </div>
                 `;
                }).join('');
            }
        }

        // 3. Friends List (Split Tab)
        const friendsGrid = document.getElementById('friends-grid-list');
        if (friendsGrid) {
            const friendsHtml = state.friends.map((f, idx) => {
                let dotColor = 'blue'; let pClass = 'neutral'; let subtitle = "Settled up";
                if (f.amount > 0.01) { dotColor = 'green'; pClass = 'positive'; subtitle = `Owes €${f.amount.toFixed(2)}`; f.status = 'owe-you'; }
                else if (f.amount < -0.01) { dotColor = 'green'; pClass = 'negative'; subtitle = `You owe €${Math.abs(f.amount).toFixed(2)}`; f.status = 'you-owe'; }
                else { f.status = 'settled'; }

                const imgId = idx + 6;
                return `
              <div class="friend-item">
                <div class="avatar-wrapper ${f.status}">
                  <img src="https://i.pravatar.cc/150?img=${imgId}" alt="${f.name}">
                  <div class="status-dot ${dotColor}"></div>
                </div>
                <h5>${f.name}</h5>
                <p class="${pClass}">${subtitle}</p>
              </div>
              `;
            }).join('');
            const addNewBtn = `<div class="friend-item new" id="add-friend-btn"><div class="add-friend-btn"><i class="fa-solid fa-user-plus"></i></div><h5>Add New</h5></div>`;
            friendsGrid.innerHTML = friendsHtml + addNewBtn;
        }

        // Dynamic Active Groups Grid (Split Tab)
        const groupsGrid = document.querySelector('.groups-grid');

        const activeGroupsHtml = state.transactions.filter(tx => tx.type === 'split').map(tx => {
            const totalPeople = (tx.splitDetails ? tx.splitDetails.length : 0) + 1;
            const share = Math.abs(tx.amount) / totalPeople;

            const myContribs = (tx.payments || []).filter(p => p.friendId === 'you').reduce((s, p) => s + p.amount, 0);
            const myNet = myContribs - share;

            let groupBottomHtml = "";

            const participants = [{ id: 'you', name: 'You' }, ...(tx.splitDetails || []).map(d => state.friends.find(f => f.id === d.id)).filter(Boolean)];

            let settledCount = 0;
            participants.forEach(p => {
                const contribs = (tx.payments || []).filter(pnt => String(pnt.friendId) === String(p.id)).reduce((s, pnt) => s + pnt.amount, 0);
                if (contribs >= share) settledCount++;
            });

            if (Math.abs(myNet) < 0.01) {
                groupBottomHtml = `
                  <div class="amount-owed neutral" style="color: gray;">
                    <span class="label">STATUS</span>
                    <span class="val" style="color: #20c997;">SETTLED</span>
                  </div>
              `;
            } else if (myNet > 0) {
                groupBottomHtml = `
                  <div class="amount-owed positive">
                    <span class="label">YOU ARE OWED</span>
                    <span class="val">$${Math.abs(myNet).toFixed(2)}</span>
                  </div>
              `;
            } else {
                groupBottomHtml = `
                  <div class="amount-owed negative">
                    <span class="label">YOU OWE</span>
                    <span class="val">$${Math.abs(myNet).toFixed(2)}</span>
                  </div>
              `;
            }

            let iconClass = "cyan-glass"; let icon = "fa-plane";
            if (tx.category === 'Housing') { iconClass = "pink-glass"; icon = "fa-house"; }
            if (tx.category === 'Food') { iconClass = "purple-glass"; icon = "fa-utensils"; }

            return `
              <div class="group-card">
                <div class="group-top">
                  <div class="icon-box ${iconClass}"><i class="fa-solid ${icon}"></i></div>
                  <span class="badge trip">${tx.category || 'General'}</span>
                </div>
                <h4>${tx.title}</h4>
                <p class="status">${settledCount} / ${participants.length} members settled</p>
                <div class="group-bottom">
                  <div class="avatars">
                     ${participants.slice(0, 4).map((p, idx) => `<img src="https://i.pravatar.cc/150?u=${p.id}" alt="${p.name}">`).join('')}
                     ${participants.length > 4 ? `<div class="avatar-more">+${participants.length - 4}</div>` : ''}
                  </div>
                  ${groupBottomHtml}
                </div>
                ${Math.abs(myNet) > 0.01 ? `<button class="settle-quick-btn" data-id="${tx.id}" style="margin-top: 15px; width: 100%; background: rgba(32,201,151,0.1); color: #20c997; border: 1px solid rgba(32,201,151,0.3); padding: 8px; border-radius: 8px; cursor:pointer; font-weight: 500;"><i class="fa-solid fa-hand-holding-dollar" style="margin-right:6px;"></i> Cash Settlement</button>` : ''}
              </div>
          `;
        }).join('');

        if (groupsGrid) {
            if (activeGroupsHtml) groupsGrid.innerHTML = activeGroupsHtml;
            else groupsGrid.innerHTML = `<p style="color: gray; padding: 1rem;">No active trips or groups. Create a Split Bill to begin tracking.</p>`;
        }

        // Split Modal Checkboxes
        const fChecklist = document.getElementById('split-friends-list');
        if (fChecklist) {
            fChecklist.innerHTML = state.friends.map(f => `
             <label class="friend-check">
               <input type="checkbox" value="${f.id}" class="friend-checkbox">
               <span>${f.name}</span>
             </label>
          `).join('');
        }

        // Dynamic Budgets
        const budgetGrid = document.getElementById('budgets-grid-dynamic');
        if (budgetGrid) {
            const budgs = calculateBudgets();
            budgetGrid.innerHTML = budgs.map(b => `
            <div class="budget-card glow-${b.colorClass}">
              <div class="card-top">
                <div class="icon-box ${b.colorClass}-glass"><i class="fa-solid ${b.icon}"></i></div>
                <span class="percent-used ${b.percentage > 90 ? 'pink' : ''}">${b.percentage}% used</span>
              </div>
              <h4>${b.name}</h4>
              <div class="amounts"><strong>$${b.spent.toLocaleString()}</strong> <span>/ $${b.limit.toLocaleString()}</span></div>
              <div class="progress-bar-bg"><div class="progress-bar fill-${b.colorClass}" style="width: ${b.percentage}%"></div></div>
            </div>
          `).join('');
        }

        // Dynamic Investment Wallet Total
        const invWalletTotal = document.getElementById('investment-wallet-val');
        if (invWalletTotal) {
            const sum = state.investments.reduce((acc, inv) => acc + inv.value, 0);
            invWalletTotal.textContent = sum.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
        }

        // Dynamic Monthly Spending Bar Chart
        const barChart = document.getElementById('finance-bar-chart');
        if (barChart) {
            const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN']; // Mock sequence
            barChart.innerHTML = state.monthlySpendingData.slice(0, 6).map((val, i) => {
                const active = val > 75;
                return `
             <div class="bar-col">
               <div class="bar ${active ? 'active' : 'muted'}" style="height: ${val}%"></div>
               <span class="${active ? 'active-lbl' : ''}">${months[i]}</span>
             </div>
             `;
            }).join('');
        }

        // Habits Log
        const streakEl = document.getElementById('habit-streak-val');
        if (streakEl) streakEl.textContent = state.habits.streak;
        const gymLogBtn = document.getElementById('gym-log-btn');
        const gymStatus = document.getElementById('gym-status-txt');
        if (state.habits.gymLogged && gymLogBtn) { gymLogBtn.style.display = 'none'; gymStatus.innerHTML = "<span style='color: #00f0ff'>Completed</span>"; }
        const medLogBtn = document.getElementById('med-log-btn');
        const medStatus = document.getElementById('med-status-txt');
        const medCheck = document.getElementById('med-check-icon');
        if (state.habits.meditationLogged && medLogBtn) { medLogBtn.style.display = 'none'; medStatus.innerHTML = "Done"; medCheck.style.display = 'flex'; }

        // Dynamically injected Tracker API mapping natively to habits UI
        if (state.habitTracks) {
            renderHabitForge();
        }
    };

    function renderHabitForge() {
        // Render Active Goals Rings
        const ringsContainer = document.getElementById('dynamic-goals-rings');
        if (ringsContainer) {
            const colors = ['#b197fc', '#00f0ff', '#ff4b72', '#20c997', '#ffb84d'];
            ringsContainer.innerHTML = state.habitTracks.slice(0, 4).map((track, idx) => {
                const perc = Math.min(100, Math.floor((track.history.length / track.target) * 100));
                const color = colors[idx % colors.length];
                return `
                <div class="ring-item">
                  <div class="ring-circle" style="--perc: ${perc}%; --color: ${color};">
                    <div class="ring-inner"><span>${perc}%</span></div>
                  </div>
                  <p>${track.name.toUpperCase()}</p>
                </div>`;
            }).join('');
        }

        const container = document.getElementById('dynamic-habits-container');
        if (!container) return;

        container.innerHTML = state.habitTracks.map(track => {
            const historyCount = track.history.length;
            const percentage = Math.min(100, (historyCount / track.target) * 100);

            let nodesHtml = '';
            for (let i = 0; i < track.target; i++) {
                const isSelected = track.history.includes(i);
                const filled = isSelected ? 'filled gym' : '';
                const symbol = isSelected ? '✔' : '';
                nodesHtml += `<div class="track-node ${filled}" data-habit="${track.id}" data-day="${i}">${symbol}</div>`;
            }

            const headerBadge = historyCount >= track.target
                ? `<span style='color:#00f0ff; font-weight:bold; font-size: 0.9rem;'><i class='fa-solid fa-check'></i> Completed!</span>`
                : `<span style='color:#aaa; font-size: 0.9rem;'>You are on Day ${historyCount} of ${track.target} days</span>`;

            return `
            <div class="dyn-habit-card card glass-card">
              <div class="dyn-habit-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 10px;">
                <h4 style="margin:0;"><i class="fa-solid fa-star" style="color: var(--brand-purple);"></i> ${track.name}</h4>
                ${headerBadge}
              </div>
              <div class="progress-bar-bg" style="background: rgba(255,255,255,0.05); height: 4px; border-radius: 2px;">
                 <div class="progress-bar fill-purple" style="width: ${percentage}%; background: #00f0ff; height: 100%; border-radius: 2px; transition: 0.3s;"></div>
              </div>
              <div class="track-grid">
                ${nodesHtml}
              </div>
            </div>`;
        }).join('');

        // Event bindings for track nodes
        document.querySelectorAll('.track-node').forEach(node => {
            node.addEventListener('click', (e) => {
                const habitId = e.currentTarget.getAttribute('data-habit');
                const dayIndex = parseInt(e.currentTarget.getAttribute('data-day'));

                const track = state.habitTracks.find(h => h.id === habitId);
                if (!track) return;

                if (track.history.includes(dayIndex)) {
                    track.history = track.history.filter(d => d !== dayIndex);
                } else {
                    track.history.push(dayIndex);
                }
                saveState();
                renderHabitForge();
            });
        });
    }

    renderApp();

    // ---- TAB SWITCHING ENGINE DEPRECATED ----
    // Application is now a Multi-Page Architecture (MPA) using native browser routing

    // ---- MODAL & REVERTS & PAYMENTS ----

    let editingSplitId = null;
    let currentPayments = [];

    function populatePaymentDropdown() {
        const checkedBoxes = Array.from(document.querySelectorAll('.friend-checkbox:checked'));
        const activeFriends = checkedBoxes.map(cb => {
            const fId = parseInt(cb.value);
            return state.friends.find(f => f.id === fId);
        }).filter(Boolean);

        const paySelect = document.getElementById('payment-friend');
        if (paySelect) {
            paySelect.innerHTML = `<option value="you">You</option>` + activeFriends.map(f => `<option value="${f.id}">${f.name}</option>`).join('');
        }
    }

    document.addEventListener('change', (e) => {
        if (e.target.classList.contains('friend-checkbox')) populatePaymentDropdown();
    });

    function renderPaymentsUI() {
        const amtInput = parseFloat(document.getElementById('split-amount').value) || 0;
        const totalPayments = currentPayments.reduce((sum, p) => sum + p.amount, 0);
        const remaining = Math.max(0, amtInput - totalPayments);

        document.getElementById('split-remaining-val').textContent = remaining.toFixed(2);

        const list = document.getElementById('payments-list');
        if (currentPayments.length === 0) {
            list.innerHTML = `<p style="color: var(--text-muted); font-size: 0.8rem; margin: 10px 0;">No payments yet.</p>`;
            return;
        }

        list.innerHTML = currentPayments.map((p, idx) => {
            let fname = 'Unknown';
            if (p.friendId === 'you') fname = 'You';
            else {
                const f = state.friends.find(fr => String(fr.id) === String(p.friendId));
                if (f) fname = f.name;
            }
            return `
          <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.03); padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05); font-size: 0.85rem;">
            <div>
              <strong style="color: #00f0ff;">${fname}</strong> paid <strong>$${p.amount.toFixed(2)}</strong>
              ${p.note ? `<br><span style="color: gray; font-size: 0.75rem;">"${p.note}"</span>` : ''}
            </div>
            <button type="button" class="icon-btn remove-payment-btn" data-idx="${idx}" style="width: 24px; height: 24px;"><i class="fa-solid fa-xmark"></i></button>
          </div>
          `;
        }).join('');
        renderParticipantsStatus();
    }

    function renderParticipantsStatus() {
        const statusDiv = document.getElementById('split-participants-status');
        const listDiv = document.getElementById('participant-status-list');

        const amtInput = parseFloat(document.getElementById('split-amount').value) || 0;

        const checkedBoxes = Array.from(document.querySelectorAll('.friend-checkbox:checked'));
        const activeFriends = checkedBoxes.map(cb => {
            const fId = parseInt(cb.value);
            return state.friends.find(f => f.id === fId);
        }).filter(Boolean);

        const participants = [{ id: 'you', name: 'You' }, ...activeFriends];
        const totalPeople = participants.length;

        if (amtInput <= 0 || totalPeople === 0) {
            if (statusDiv) statusDiv.style.display = 'none';
            return;
        }

        if (statusDiv) statusDiv.style.display = 'block';
        const share = amtInput / totalPeople;

        if (listDiv) {
            listDiv.innerHTML = participants.map(p => {
                const contribs = currentPayments.filter(pay => String(pay.friendId) === String(p.id)).reduce((s, pay) => s + pay.amount, 0);
                const net = contribs - share;

                let statusHtml = '';
                let rowBg = 'rgba(255,255,255,0.03)';
                if (Math.abs(net) < 0.01) {
                    statusHtml = '<span style="color: #20c997; font-weight: bold; font-size: 0.8rem;">Settled</span>';
                    rowBg = 'rgba(32, 201, 151, 0.05)';
                } else if (net > 0) {
                    statusHtml = `<span style="color: #00f0ff; font-weight: 500; font-size: 0.8rem;">Overpaid +$${net.toFixed(2)}</span>`;
                } else {
                    statusHtml = `<span style="color: #ff4b72; font-weight: 500; font-size: 0.8rem;">Pending $${Math.abs(net).toFixed(2)}</span>`;
                }

                return `
             <div style="display: flex; justify-content: space-between; padding: 10px 14px; background: ${rowBg}; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05); align-items: center;">
                <div>
                    <strong style="color: var(--text-main); font-size: 0.85rem;">${p.name === 'You' ? 'You (Me)' : p.name}</strong> 
                    <span style="color: gray; font-size: 0.75rem; margin-left: 6px;">(Share: $${share.toFixed(2)} | Paid: $${contribs.toFixed(2)})</span>
                </div>
                ${statusHtml}
             </div>
             `;
            }).join('');
        }
    }

    document.getElementById('split-amount')?.addEventListener('input', () => {
        if (editingSplitId !== null) renderPaymentsUI();
    });

    document.getElementById('add-payment-btn')?.addEventListener('click', () => {
        const fId = document.getElementById('payment-friend').value;
        const pAmt = parseFloat(document.getElementById('payment-amount').value);
        const pNote = document.getElementById('payment-note').value;

        if (!fId || isNaN(pAmt) || pAmt <= 0) return alert("Enter a valid payment amount");

        currentPayments.push({ friendId: fId, amount: pAmt, note: pNote, date: new Date().toLocaleDateString() });

        document.getElementById('payment-amount').value = '';
        document.getElementById('payment-note').value = '';
        renderPaymentsUI();
    });

    document.addEventListener('click', (e) => {
        const rmBtn = e.target.closest('.remove-payment-btn');
        if (rmBtn) {
            const idx = parseInt(rmBtn.dataset.idx);
            currentPayments.splice(idx, 1);
            renderPaymentsUI();
        }
    });


    function applyTransaction(tx) {
        if (tx.type !== 'split') return;
        const totalPeople = (tx.splitDetails ? tx.splitDetails.length : 0) + 1;
        const share = Math.abs(tx.amount) / totalPeople;

        const myContribs = (tx.payments || []).filter(p => String(p.friendId) === 'you').reduce((s, p) => s + p.amount, 0);
        state.balance -= myContribs;
        state.expenses += share;

        if (tx.splitDetails) {
            tx.splitDetails.forEach(detail => {
                const fId = detail.id;
                const fContribs = (tx.payments || []).filter(p => String(p.friendId) === String(fId)).reduce((s, p) => s + p.amount, 0);
                const debtToMe = share - fContribs;
                const f = state.friends.find(friend => String(friend.id) === String(fId));
                if (f) f.amount += debtToMe;
            });
        }
    }

    function settleSplitBill(txId) {
        const tx = state.transactions.find(t => t.id === txId);
        if (!tx || tx.type !== 'split') return;

        const totalPeople = (tx.splitDetails ? tx.splitDetails.length : 0) + 1;
        const share = Math.abs(tx.amount) / totalPeople;

        revertTransaction(tx);

        const participants = [{ id: 'you', name: 'You' }, ...(tx.splitDetails || []).map(d => state.friends.find(f => f.id === d.id)).filter(Boolean)];

        let settledLogText = [];

        participants.forEach(p => {
            const contribs = (tx.payments || []).filter(pay => String(pay.friendId) === String(p.id)).reduce((s, pay) => s + pay.amount, 0);
            const net = contribs - share;

            if (net < -0.01) {
                const amountOwed = Math.abs(net);
                if (!tx.payments) tx.payments = [];
                tx.payments.push({ friendId: p.id, amount: amountOwed, note: 'Cash Settlement', date: new Date().toLocaleDateString() });

                if (p.id === 'you') settledLogText.push(`You paid $${amountOwed.toFixed(2)}`);
                else settledLogText.push(`${p.name} paid $${amountOwed.toFixed(2)}`);
            }
        });

        tx.status = "SETTLED";
        applyTransaction(tx);

        if (settledLogText.length > 0) {
            state.transactions.unshift({
                id: Date.now(),
                title: `Settled "${tx.title}"`,
                category: "Settlement",
                date: new Date().toLocaleDateString(),
                amount: 0,
                status: "COMPLETED",
                type: "log",
                desc: settledLogText.join(', ')
            });
        }

        saveState(); renderApp();
    }

    function revertTransaction(tx) {
        if (!tx) return;

        const totalPeople = tx.splitDetails ? tx.splitDetails.length + 1 : 1;
        const share = Math.abs(tx.amount) / totalPeople;

        const myContributions = (tx.payments || []).filter(p => String(p.friendId) === 'you').reduce((s, p) => s + p.amount, 0);
        state.balance += myContributions;
        state.expenses -= share;

        if (tx.splitDetails) {
            tx.splitDetails.forEach(detail => {
                const fId = detail.id;
                const fShare = detail.amount;
                const fContribs = (tx.payments || []).filter(p => String(p.friendId) === String(fId)).reduce((s, p) => s + p.amount, 0);
                const debtToMe = fShare - fContribs;

                const f = state.friends.find(friend => String(friend.id) === String(fId));
                if (f) f.amount -= debtToMe;
            });
        }

        state.transactions = state.transactions.filter(t => t.id !== tx.id);
    }

    const entryModal = document.getElementById('entry-modal');
    document.getElementById('open-entry-modal')?.addEventListener('click', () => entryModal.classList.add('show'));
    document.getElementById('cancel-entry')?.addEventListener('click', () => entryModal.classList.remove('show'));

    document.getElementById('save-entry')?.addEventListener('click', () => {
        const title = document.getElementById('entry-title').value;
        const amt = parseFloat(document.getElementById('entry-amount').value);
        const type = document.getElementById('entry-type').value;
        if (!title || isNaN(amt)) return alert('Please enter valid details');
        const finalAmt = type === 'expense' ? -Math.abs(amt) : Math.abs(amt);
        state.balance += finalAmt;
        if (type === 'expense') state.expenses += Math.abs(amt);
        state.transactions.unshift({ id: Date.now(), title, category: type === 'income' ? 'Income' : 'General', date: new Date().toLocaleDateString(), amount: finalAmt, status: "COMPLETED", type });
        saveState(); renderApp(); entryModal.classList.remove('show');
        document.getElementById('entry-title').value = ''; document.getElementById('entry-amount').value = '';
    });

    // Split Bill Modal Initialization
    const splitModal = document.getElementById('split-modal');
    document.getElementById('open-split-modal-btn')?.addEventListener('click', () => {
        editingSplitId = null;
        currentPayments = [];
        document.getElementById('split-title').value = '';
        document.getElementById('split-amount').value = '';
        document.querySelectorAll('.friend-checkbox').forEach(cb => cb.checked = false);

        document.getElementById('payment-amount').value = '';
        document.getElementById('payment-note').value = '';

        populatePaymentDropdown();
        renderPaymentsUI();

        splitModal.classList.add('show');
    });
    document.getElementById('cancel-split')?.addEventListener('click', () => splitModal.classList.remove('show'));

    document.getElementById('save-split')?.addEventListener('click', () => {
        const title = document.getElementById('split-title').value;
        const amt = parseFloat(document.getElementById('split-amount').value);
        const category = document.getElementById('split-cat').value;

        const checkboxes = document.querySelectorAll('.friend-checkbox:checked');
        const selectedIds = Array.from(checkboxes).map(cb => parseInt(cb.value));

        if (!title || isNaN(amt)) return alert('Valid bill details required.');

        if (editingSplitId) {
            const oldTx = state.transactions.find(t => t.id === editingSplitId);
            revertTransaction(oldTx);
        }

        const totalPeople = selectedIds.length + 1;
        const share = amt / totalPeople;
        const splitDetails = selectedIds.map(id => ({ id, amount: share }));

        const totalPayments = currentPayments.reduce((sum, p) => sum + p.amount, 0);
        const remaining = Math.max(0, amt - totalPayments);
        const statusStr = remaining <= 0 ? "SETTLED" : "PENDING SPLIT";

        const newTx = {
            id: editingSplitId || Date.now(),
            title,
            category: category,
            date: new Date().toLocaleDateString(),
            amount: -amt,
            status: statusStr,
            type: "split",
            splitDetails,
            payments: currentPayments
        };

        applyTransaction(newTx);
        state.transactions.unshift(newTx);

        editingSplitId = null;
        saveState(); renderApp(); splitModal.classList.remove('show');

        document.getElementById('split-title').value = ''; document.getElementById('split-amount').value = '';
        checkboxes.forEach(cb => cb.checked = false);
    });

    // Global Actions
    document.addEventListener('click', (e) => {
        // Add Friend
        if (e.target.closest('#add-friend-btn')) {
            document.getElementById('friend-name-input').value = '';
            document.getElementById('add-friend-modal').classList.add('show');
        }

        if (e.target.closest('#cancel-friend')) {
            document.getElementById('add-friend-modal').classList.remove('show');
        }

        if (e.target.closest('#save-friend')) {
            const name = document.getElementById('friend-name-input').value.trim();
            if (!name) return alert('Name required');
            const newId = Date.now();
            state.friends.push({ id: newId, name: name, amount: 0, status: 'settled' });
            saveState();
            renderApp();
            document.getElementById('add-friend-modal').classList.remove('show');
        }

        // Settlement Action
        if (e.target.closest('.settle-btn')) {
            const owesFound = state.friends.some(f => f.amount !== 0);
            if (!owesFound) return alert("Everything is already settled!");
            state.friends.forEach(f => f.amount = 0);
            saveState(); renderApp();
            const btn = e.target.closest('.settle-btn');
            const orig = btn.textContent; btn.textContent = "Settled ✔️"; btn.style.background = "#20c997";
            setTimeout(() => { btn.textContent = orig; btn.style.background = ""; }, 2000);
        }

        // Settle Quick Action
        const sqBtn = e.target.closest('.settle-quick-btn');
        if (sqBtn) {
            const id = parseInt(sqBtn.dataset.id);
            if (confirm("Process cash settlement for all pending balances on this trip?")) {
                settleSplitBill(id);
            }
        }

        // Delete Split Action
        const delBtn = e.target.closest('.delete-split-btn');
        if (delBtn) {
            const id = parseInt(delBtn.dataset.id);
            const tx = state.transactions.find(t => t.id === id);
            if (!tx) return;
            if (confirm(`Are you sure you want to delete "${tx.title}"? This will revert owed balances.`)) {
                revertTransaction(tx);
                saveState(); renderApp();
            }
        }

        // Edit Split Action
        const editBtn = e.target.closest('.edit-split-btn');
        if (editBtn) {
            const id = parseInt(editBtn.dataset.id);
            const tx = state.transactions.find(t => t.id === id);
            if (!tx) return;

            editingSplitId = id;
            document.getElementById('split-title').value = tx.title;
            document.getElementById('split-amount').value = Math.abs(tx.amount);
            document.getElementById('split-cat').value = tx.category;

            const checkboxes = document.querySelectorAll('.friend-checkbox');
            checkboxes.forEach(cb => {
                const fid = parseInt(cb.value);
                if (tx.splitDetails && tx.splitDetails.find(d => d.id === fid)) {
                    cb.checked = true;
                } else {
                    cb.checked = false;
                }
            });

            currentPayments = tx.payments ? JSON.parse(JSON.stringify(tx.payments)) : [];

            document.getElementById('payment-amount').value = '';
            document.getElementById('payment-note').value = '';

            populatePaymentDropdown();
            renderPaymentsUI();
            splitModal.classList.add('show');
        }

        // Habits Actions
        if (e.target.closest('#gym-log-btn')) {
            state.habits.gymLogged = true; state.habits.streak += 1; saveState(); renderApp();
        }
        if (e.target.closest('#med-log-btn')) {
            state.habits.meditationLogged = true; if (!state.habits.gymLogged) state.habits.streak += 1; saveState(); renderApp();
        }

        // Custom Habit Modal Flow
        if (e.target.closest('#open-add-habit-modal')) {
            document.getElementById('add-habit-modal').style.display = 'flex';
        }
        if (e.target.closest('#cancel-add-habit')) {
            document.getElementById('add-habit-modal').style.display = 'none';
        }
        if (e.target.closest('#save-add-habit')) {
            const nameInput = document.getElementById('habit-name-input');
            const durInput = document.getElementById('habit-dur-input');
            const name = nameInput.value.trim();
            const dur = parseInt(durInput.value) || 30;

            if (!name) return alert("Please enter a habit name.");

            if (!state.habitTracks) state.habitTracks = [];
            state.habitTracks.push({
                id: 'custom_' + Date.now(),
                name: name,
                target: dur,
                history: []
            });
            saveState();
            if (typeof renderHabitForge === 'function') renderHabitForge();
            document.getElementById('add-habit-modal').style.display = 'none';
            nameInput.value = '';
        }
    });

    // Localized clock
    setInterval(() => {
        const timeEl = document.getElementById('current-time');
        if (!timeEl) return;
        const now = new Date();
        timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }, 1000);
});






