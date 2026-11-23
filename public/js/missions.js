/* 回憶僑大 NTNU Linkou Days - missions (the phone's Missions app).
   Small goals that teach the game and send you all over campus. When one is done you get a toast,
   and you claim its coins in Phone > Missions. Progress is saved with your account in this browser.

   A mission listens for one kind of event (game.js calls Missions.track(event, value)):
     - no goal:  the first event completes it
     - goal: N   count events (a number value adds that many, e.g. students served)
     - match: x  only events whose value is x
     - set: [..] every value in the set, in any order (e.g. every building) */
(function () {
  'use strict';
  let hooks = {}, defs = [];

  function build(places) {
    const dorms = ['pu_f1', 'girls1_f1', 'boys1_f1', 'cheng_f1', 'boys2_f1', 'zheng_f1'];
    defs = [
      // getting started: learn how the game works
      { id: 'chat', group: 'GETTING STARTED', title: 'Say Hello', text: 'Send a chat message (Enter or T, or the ... button on a phone).', reward: 5, on: 'chat' },
      { id: 'emote', group: 'GETTING STARTED', title: 'Express Yourself', text: 'Use an emote: keys 1 to 5.', reward: 5, on: 'emote' },
      { id: 'bag', group: 'GETTING STARTED', title: 'Check Your Bag', text: 'Open your backpack (I, or the BAG button). Your coins are in there.', reward: 5, on: 'bag' },
      { id: 'run', group: 'GETTING STARTED', title: 'In a Hurry', text: 'Run 30 steps: hold Shift, or drag the stick further on a phone.', reward: 5, on: 'run', goal: 30 },
      { id: 'stairs', group: 'GETTING STARTED', title: 'Up the Stairs', text: 'Climb to Lequn Hall 3F. Stairs are at the right end of every hallway.', reward: 10, on: 'enter', match: 'lequn3' },
      { id: 'locked', group: 'GETTING STARTED', title: 'Locked Out', text: 'Find a building whose door is locked.', reward: 5, on: 'locked' },
      { id: 'bike', group: 'GETTING STARTED', title: 'Pedal Power', text: 'Ride a YouBike 50 tiles. Walk into a bike rack (near the gate, the dorms and the courts) to take one.', reward: 10, on: 'bike', goal: 50 },
      { id: 'sit', group: 'GETTING STARTED', title: 'Take a Break', text: 'Sit on a bench: walk into it.', reward: 5, on: 'sit' },
      { id: 'shop', group: 'GETTING STARTED', title: 'New Look', text: 'Buy something to wear in the NET app on your phone.', reward: 10, on: 'buy' },
      { id: 'nosignal', group: 'GETTING STARTED', title: 'No Signal', text: 'Open your phone inside the Auditorium.', reward: 5, on: 'nosignal' },
      { id: 'idcard', group: 'GETTING STARTED', title: 'Say Cheese', text: 'Look at your student ID card: Backpack > STUDENT ID.', reward: 5, on: 'idcard' },
      // food and drink from the vending machines and the Fulishe mini mart
      { id: 'drink', group: 'FOOD AND DRINK', title: 'Thirsty?', text: 'Buy a drink from a vending machine, then drink it from your backpack.', reward: 5, on: 'drink' },
      { id: 'snack', group: 'FOOD AND DRINK', title: 'Snack Time', text: 'Buy a snack at the Fulishe mini mart, then eat it from your backpack.', reward: 5, on: 'eat' },
      { id: 'luosifen', group: 'FOOD AND DRINK', title: 'Brave Eater', text: 'Eat a bowl of Luosifen. Everyone nearby will smell it!', reward: 15, on: 'eat', match: 'luosifen' },
      // the mini games
      { id: 'lunch', group: 'MINI GAMES', title: 'Lunch Shift', text: 'Serve 10 students in Lunch Rush.', reward: 10, on: 'lunch-served', goal: 10 },
      { id: 'patrol', group: 'MINI GAMES', title: 'Night Watch', text: 'Catch 3 smokers in Night Patrol.', reward: 10, on: 'patrol-catch', goal: 3 },
      { id: 'class', group: 'MINI GAMES', title: 'Good Student', text: 'Make 3 classes on time in Class Rush.', reward: 10, on: 'class-ontime', goal: 3 },
      { id: 'friend', group: 'MINI GAMES', title: 'Friendly Match', text: 'Play a multiplayer match against a friend (Mini Games > any game > Multiplayer).', reward: 15, on: 'mp-match' },
      // explore the campus
      { id: 'buildings', group: 'EXPLORE', title: 'Campus Explorer', text: 'Walk into every building on campus.', reward: 50, on: 'enter', set: places.map(p => p.id), names: places },
      { id: 'dorms', group: 'EXPLORE', title: 'Dorm Tour', text: 'Visit all six student dorms.', reward: 20, on: 'enter', set: dorms, names: places.filter(p => dorms.includes(p.id)) },
      { id: 'outdoors', group: 'EXPLORE', title: 'Fresh Air', text: 'Visit the Lake, the Athletic Field, the Tennis Courts and the Lotus Pond.', reward: 15, on: 'region',
        set: ['The Lake', 'Athletic Field', 'Tennis Courts', 'Lotus Pond'] },
      { id: 'notice', group: 'EXPLORE', title: 'Stay Informed', text: 'Read a notice on the board in the Administration Building 1F hallway. Walk into the board to read it.', reward: 10, on: 'notice-read' },
      { id: 'snake', group: 'EXPLORE', title: 'Snake Escape', text: 'When a snake chases you, run into a building to get away.', reward: 15, on: 'snake-escape' },
      { id: 'savenotice', group: 'EXPLORE', title: 'Bookmark It', text: 'Save an announcement to your phone, then find it in the Announcements app.', reward: 5, on: 'notice-saved' }
    ];
  }
  // where a mission's progress is kept on the account
  function data() {
    const a = hooks.account ? hooks.account() : null;
    if (!a) return null;
    if (!a.missions || typeof a.missions !== 'object') a.missions = {};
    const m = a.missions;
    m.p = m.p || {}; m.done = m.done || {}; m.claimed = m.claimed || {};
    return m;
  }
  const goalOf = d => (d.set ? d.set.length : d.goal || 1);
  function progressOf(d, m) {
    const v = m.p[d.id];
    if (d.set) return Array.isArray(v) ? v.filter(x => d.set.includes(x)).length : 0;
    return Math.min(goalOf(d), v | 0);
  }
  function track(ev, value) {
    const m = data();
    if (!m) return;
    let changed = false;
    for (const d of defs) {
      if (d.on !== ev || m.done[d.id]) continue;
      if (d.match != null && value !== d.match) continue;
      if (d.set) {
        if (!d.set.includes(value)) continue;
        const have = Array.isArray(m.p[d.id]) ? m.p[d.id] : (m.p[d.id] = []);
        if (have.includes(value)) continue;
        have.push(value);
      } else {
        m.p[d.id] = (m.p[d.id] | 0) + (typeof value === 'number' && value > 0 ? value : 1);
      }
      changed = true;
      if (progressOf(d, m) >= goalOf(d)) { m.done[d.id] = true; if (hooks.onComplete) hooks.onComplete(d); }
    }
    if (changed && hooks.save) hooks.save();
  }
  function list() {
    const m = data() || { p: {}, done: {}, claimed: {} };
    return defs.map(d => {
      const have = d.set && Array.isArray(m.p[d.id]) ? m.p[d.id] : [];
      return {
        id: d.id, group: d.group, title: d.title, text: d.text, reward: d.reward,
        progress: m.done[d.id] ? goalOf(d) : progressOf(d, m), goal: goalOf(d),
        done: !!m.done[d.id], claimed: !!m.claimed[d.id],
        missing: d.names ? d.names.filter(p => !have.includes(p.id)).map(p => p.name) :
          d.set ? d.set.filter(x => !have.includes(x)) : null
      };
    });
  }
  // returns the coins to add, or 0 if the mission cannot be claimed
  function claim(id) {
    const m = data(), d = defs.find(x => x.id === id);
    if (!m || !d || !m.done[id] || m.claimed[id]) return 0;
    m.claimed[id] = true;
    if (hooks.save) hooks.save();
    return d.reward;
  }
  function claimable() {
    const m = data();
    if (!m) return 0;
    return defs.filter(d => m.done[d.id] && !m.claimed[d.id]).length;
  }

  window.Missions = {
    init(h) { hooks = h || {}; build(hooks.places || []); },
    track, list, claim, claimable
  };
})();
