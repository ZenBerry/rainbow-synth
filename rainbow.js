let output;
let channels = [];
let activeChannels = {};
let just = false;
let midiOut = false;

let prevKey = 0;
let loudness;
let lastPlayedFreq = false;
let justRoot = 440;
let justRootSemitonesFromStart = 0;
let altPressed = false;
let frequencyList = [];
const justOctaves = 4;

const baseFrequency = 440;
let octaves = true;
const notesOrder = [1, 3, 5, 7, 9, 11, 2, 4, 6, 8 ,10 ,12];
const universalMajorIndexPattern = [0, 1, 2, 8, 9, 10, 11];
let lastPlayedNoteNumber = 1;
let scaleMode = false;
let scale = notesOrder.filter((_, index) => universalMajorIndexPattern.includes(index));

const tones = {};
const semitonesFromStart = {};

let notesPlaying = {}; // Track notes currently playing by MIDI note number
const keysPressed = {}; // Object to track pressed keys

let prevSemitonesFromStart = false;

//2025 revision begin: draws buttons programmatically.
const layout = [
  ['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal'],
  ['KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP','BracketLeft','BracketRight'],
  ['KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL','Semicolon','Quote','Backslash'],
  ['KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM','Comma','Period','Slash', 'nothing', 'nothing2']
];

const chars = [
  ['1','2','3','4','5','6','7','8','9','0','-','='],
  ['Q','W','E','R','T','Y','U','I','O','P','[',']'],
  ['A','S','D','F','G','H','J','K','L',';',"'",'\\'],
  ['Z','X','C','V','B','N','M',',','.','/','','']
];

const table = document.getElementsByClassName('synth-table')[0];

function drawAndPopulate(baseFreq = 440, mode = "zen_bass") {
  table.innerHTML = '';

  for (let line = 0; line < layout.length; line++) {
    const tr = document.createElement('tr');

    for (let button = 0; button < layout[line].length; button++) {
      const code = layout[line][button];

      let semitones = 0;
      if (mode === "zen_bass") {
        semitones = button;
        for (let l = 0; l < line; l++) {
          semitones -= (l % 2 === 0) ? 5 : 7;
        }
      } else if (mode === "bass") {
        semitones = button - line * 5;
      } else {
        semitones = button * 2 + line;
        if ((line * 12 + button) > 19) {
          semitones += 12;
        }
      }

      const freq = baseFreq * Math.pow(2, semitones / 12);
      tones[code] = freq;
      semitonesFromStart[code] = semitones;

      const td = document.createElement('td');
      const btn = document.createElement('button');
      btn.className = 'note synth-btn';
      btn.setAttribute('data-code', code);
      btn.setAttribute('data-freq', freq);
      const hue = freq ? (Math.log2(freq / baseFreq) * 360) % 360 : 0;
      btn.style.backgroundColor = `hsla(${hue}, 90%, 80%, 0.4)`;
      
      // const step = ((semitones % 12) + 12) % 12; // always 0 to 11
      // btn.textContent = step + 1; // draw a corresponding step

      // const roundedFreq = Math.floor(freq * 100) / 100;
      // btn.textContent = roundedFreq; //draw a corresponding frequency - is static for now

      btn.textContent = chars[line][button]; // draw a corresponding keyboard key #best
      td.appendChild(btn);
      tr.appendChild(td);
    }

    table.appendChild(tr);
  }
  // SHIFTS the buttons to the right
  document.querySelectorAll("tr:nth-child(n)").forEach((el, index) => {
    el.style.left = `${20 * (index-1.5)}px`;
    el.style.position = "relative";
    el.style.display = "inline-block";
  });
}

drawAndPopulate();


//2025 revision end

const buttonRows = document.querySelectorAll('tr'); //todo 2025: remove?
const buttons = document.querySelectorAll('.note');

WebMidi
  .enable()
  .then(() => {
    output = WebMidi.outputs[0];
    // console.log(output);
    for (let i = 1; i < 16; i++) {
      channels.push(output.channels[i]);
    }
   })
  .catch(err => alert(err));
var cssLink = document.createElement("link");
cssLink.href = "rainbow.css?v=" + new Date().getTime();
cssLink.rel = "stylesheet";
cssLink.type = "text/css";
document.getElementsByTagName("head")[0].appendChild(cssLink);
document.body.style.overflow = 'hidden';

function activateChannel(key) {
  let values = Object.values(activeChannels).sort((a, b) => a - b);
  let smallest = values[0];
  if (!smallest) smallest = 0;

  for (let i = 1; i < values.length; i++) {
      if (values[i] !== smallest + 1) {
          activeChannels[key] = smallest + 1;
          return smallest + 1;
      }
      smallest = values[i];
  }

  // If all numbers are consecutive, push the next number
  if (!activeChannels.hasOwnProperty(key) && smallest < 15) {
      activeChannels[key] = smallest + 1;
      return smallest + 1;
  }

  // Sort the object by value
  activeChannels = Object.fromEntries(
      Object.entries(activeChannels).sort(([, a], [, b]) => a - b)
  );

  return false;
}

function frequencyToMidi(frequency) {
  // console.log('playing a note', frequency);
  const midiNumber = 69 + 12 * Math.log2(frequency / 440);
  return midiNumber;
}

function emitMidiNote(inputFreq, channelNumber) {
  // let midiNote = frequencyToMidi(raw_frequency);
  let bendedMidiNode = frequencyToMidi(inputFreq);
  console.log('play! Channel', channelNumber);
  const bend = (bendedMidiNode - Math.floor(bendedMidiNode))*0.5;
  console.log(bend);
  try {
    channels[channelNumber].sendPitchBend(bend);
    channels[channelNumber].playNote(Math.floor(bendedMidiNode), {duration: 3000000}); //@todo: duration is probably wrong here
  }
  catch (e) {
    console.log(e);
  }
}

function stopMidiNote(midiNote, channelNumber) {
  // let midiNote = frequencyToMidi(inputFreq);
  // channels[1].stopNote(Math.floor(midiNote));
  try {
    channels[channelNumber].stopNote(midiNote);
  } catch(e) {
    console.log(e);
  }

}

document.addEventListener('gesturestart', function (e) {
    e.preventDefault();
  });

const audioContext = new (window.AudioContext || window.webkitAudioContext)();

let oscillator;

const justRatios = [
  1,       // Unison
  16/15,   // Minor second
  9/8,     // Major second
  6/5,     // Minor third
  5/4,     // Major third
  4/3,     // Perfect fourth
  45/32,   // Augmented fourth
  3/2,     // Perfect fifth
  8/5,     // Minor sixth
  5/3,     // Major sixth
  9/5,     // Minor seventh
  15/8,     // Major seventh
];

function getJustFrequency(rootFrequency, semitonesFromRoot) {
  var reverse = false;
  if (semitonesFromRoot < 0) {
    reverse = true;
  }
  semitonesFromRoot = Math.abs(semitonesFromRoot);
  if (reverse) {
    semitonesFromRoot += justRootSemitonesFromStart
  } else {
    semitonesFromRoot -= justRootSemitonesFromStart;
  }
  if (semitonesFromRoot < 0) {
    reverse = true;
  }
  const ratioIndex = Math.abs(semitonesFromRoot % 12);
  console.log('Ratio index', ratioIndex);
  const octaveAdjustment = Math.floor(Math.abs(semitonesFromRoot) / 12);
  console.log('octave adjustment', octaveAdjustment);
  const ratio = justRatios[ratioIndex];
  console.log('calculating from', rootFrequency);
  console.log('ratio', ratio);
  console.log('semitones from root', semitonesFromRoot);
  console.log('octave adjustment', octaveAdjustment);

  if (reverse) {
    return rootFrequency / (ratio * Math.pow(2, octaveAdjustment));
  }
  return rootFrequency * ratio * Math.pow(2, octaveAdjustment);
}

let reverbNode;
let activeOscillators = {};

function createReverb() {
  const convolver = audioContext.createConvolver();
  const length = audioContext.sampleRate * 3;
  const impulse = audioContext.createBuffer(2, length, audioContext.sampleRate);
  for (let i = 0; i < 2; i++) {
    const channel = impulse.getChannelData(i);
    for (let j = 0; j < length; j++) {
      channel[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / length, 2);
    }
  }
  convolver.buffer = impulse;
  return convolver;
}

reverbNode = createReverb();
reverbNode.connect(audioContext.destination);

function playNote(frequency) {
  if (activeOscillators[frequency]) return;

  const gainNode = audioContext.createGain();
  gainNode.gain.setValueAtTime(0.05, audioContext.currentTime);

  const lowPassFilter = audioContext.createBiquadFilter();
  lowPassFilter.type = 'lowpass';
  lowPassFilter.frequency.setValueAtTime(1200, audioContext.currentTime);
  lowPassFilter.Q.setValueAtTime(0.7, audioContext.currentTime);

  const osc1 = audioContext.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(frequency, audioContext.currentTime);

  const osc2 = audioContext.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(frequency, audioContext.currentTime);

  osc1.connect(lowPassFilter);
  osc2.connect(lowPassFilter);
  lowPassFilter.connect(gainNode);
  gainNode.connect(audioContext.destination);

  osc1.start();
  osc2.start();

  activeOscillators[frequency] = { osc1, osc2, gain: gainNode };
}

function stopNote(frequency) {
  const entry = activeOscillators[frequency];
  if (!entry) return;

  const { osc1, osc2, gain } = entry;
  const now = audioContext.currentTime;

  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

  osc1.stop(now);
  osc2.stop(now);

  delete activeOscillators[frequency];
}

var baseFreq = 440;  // A4 frequency

function semitonesToFreq(semitones, multiplier = 2, tet = 12) {
  return baseFreq * Math.pow(multiplier, semitones / tet);
}

// octave down
// document.addEventListener("keydown", function (event) {
//   if (event.key === "-") {
//     // baseFreq /= 2;
//     // populateKeyboard(baseFreq);
//     console.log(window.mpe);

//   }
// });

//octave up
// document.addEventListener("keyup", function (event) {
//   if (event.key === "=") {
//     baseFreq *= 2;
//     populateKeyboard(baseFreq);
//   }
// });

// -5 semitones on space and back
// let spaceKeyPressed = false;
// document.addEventListener("keydown", function (event) {
//   if (event.code === 'Space' && !spaceKeyPressed) {
//     spaceKeyPressed = true;
//     baseFreq = baseFreq * Math.pow(2, -5 / 12);
//     drawAndPopulate(baseFreq);
//   }
// });

// document.addEventListener("keyup", function (event) {
//   if (event.code === 'Space') {
//     spaceKeyPressed = false;
//     baseFreq = baseFreq * Math.pow(2, 5 / 12);
//     drawAndPopulate(baseFreq);
//   }
// });


setInterval(() => {
  // Check for keys currently pressed in keysPressed object
  for (const key in keysPressed) {
    if (keysPressed.hasOwnProperty(key)) {
      if (tones.hasOwnProperty(key) && !notesPlaying[key]) {
        if (!lastPlayedFreq) {
          lastPlayedFreq = tones[key];
        }
        console.log(lastPlayedFreq);
        let semitonesFromPrev = semitonesFromStart[key]-prevSemitonesFromStart;
        if (prevSemitonesFromStart === false) {
          semitonesFromPrev = 0
        }
        console.log('semitones from prev: ', semitonesFromPrev);
        const freq = just ? getJustFrequency(justRoot, semitonesFromStart[key]) : semitonesToFreq(semitonesFromStart[key], 2, 12);
        if (keysPressed['Enter']) {
          justRoot = freq;
          justRootSemitonesFromStart = semitonesFromStart[key];
          document.getElementById('justRoot').innerText = justRoot;
          return; // don't play a note on enter; just set the root. but you can comment this out to play a fully dynamic temperament by holding enter
        }
        console.log('Freq: ', freq);
        let channel = activateChannel(key);
        midiOut ? emitMidiNote(freq, channel) : playNote(freq); //todo: temperedFreq #Eugene from 2025: m?
        notesPlaying[key] = freq; // Mark note as playing
        prevSemitonesFromStart = semitonesFromStart[key];
        lastPlayedFreq = freq;
      }
    }
  }
}, 5); // Polling interval in milliseconds

document.addEventListener('keydown', (event) => {
  const key = event.code;

  // Mark the key as pressed in keysPressed object if no command key is pressed
  if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
    keysPressed[key] = true;
  }
  // Visual Animation
  buttons.forEach(button => {
    const keyFrequency = parseFloat(button.dataset.freq);
    console.log('keyFrequency', keyFrequency);
    if (tones[key] && tones[key].toFixed(2) === keyFrequency.toFixed(2)) {
      button.style.transform = 'scale(1.5)';
      button.style.transition = 'transform 0.1s ease-in-out';
    }
  });
  console.log('KEYS PRESSED', keysPressed);
});

document.addEventListener('keyup', (event) => {
  const key = event.code;
  console.log(notesPlaying[key]);
  stopNote(notesPlaying[key]);
  const midiNoteToStop =  Math.floor(frequencyToMidi(notesPlaying[key]));
  console.log('stop!', midiNoteToStop);
  if (midiNoteToStop) {
    stopMidiNote(midiNoteToStop, activeChannels[key]);
  }

  // deselecting all the buttons #todo: deselect separately
  buttons.forEach(button => {
      const keyFrequency = parseFloat(button.dataset.freq);
      if (notesPlaying[key].toFixed(2) === keyFrequency.toFixed(2)) {
        button.style.transform = 'scale(1)';
        button.style.transition = 'transform 0.1s ease-in-out';
      }
    });
  
    delete keysPressed[key]; // Remove key from keysPressed object
    delete notesPlaying[key]; // Remove note from playing notes
    delete activeChannels[key]; //Remove the corresp. active channel

});

// let lastPlayed = null;
// buttons.forEach(button => {
//     ['touchstart', 'mousedown'].forEach(event => {
//         button.addEventListener(event, (e) => {
//             e.preventDefault();
//             lastPlayed = button;
//             const frequency = parseFloat(button.dataset.note);
//             // todo: add just intonation!
//             // Eugene from the future: I think it's there already, isn't it?

//             midiOut ? emitMidiNote(frequency) : playNote(frequency);
//             button.style.transform = 'scale(1.5)';
//             lastPlayedNoteNumber = Number(button.parentElement.querySelector('.synth-info').innerHTML);
//             // console.log(lastPlayedNoteNumber);
//         });
//     });
// });

// document.addEventListener('touchmove', e => {
//   let target = document.elementFromPoint(e.touches[0].clientX, e.touches[0].clientY);
//   if (target && target.classList.contains('note')) {
//     if (target !== lastPlayed) {
//       if (lastPlayed) lastPlayed.style.transform = 'scale(1)';
//       const frequency = parseFloat(target.dataset.note);
//       // todo: add just intonation!
//       midiOut ? emitMidiNote(frequency) : playNote(frequency);
//       target.style.transform = 'scale(1.5)';
//       lastPlayed = target;
//     }
//   }
// });
// ['mouseup', 'touchend'].forEach(event => {
//   document.addEventListener(event, () => {
//     if (lastPlayed) {
//       lastPlayed.style.transform = 'scale(1)';
//       lastPlayed = null;
//     }
//   });
// });

// Makes the released buttons small again (touchscreen version)
// #todo: make each button release animation independent
// buttons.forEach(button => button.addEventListener('touchend', () => {
//   button.style.transform = 'scale(1)';
//   oscillator.stop();
// }));

// COLORS the buttons
// #todo: make it DEPEND from populateKeyboard
// function drawButtons() {
//   const keys = "1234567890qwertyuiopasdfghjkl;zxcvbnm,./";
//   let keyIndex = 0;

//   buttonRows.forEach((row, rowIndex) => {
//     const buttons = row.querySelectorAll(".note");
//     buttons.forEach((button) => {
//       if (keyIndex >= keys.length) return;

//       const key = keys[keyIndex];
//       const freq = tones[key];
//       const semitones = semitonesFromStart[key];
//       let visibility = 'visible';

//       if (scaleMode && !scale.includes(semitones)) {
//         visibility = 'hidden';
//       }

//       const hue = freq ? (Math.log2(freq / baseFreq) * 360) % 360 : 0;
//       // const opacity = rowIndex % 2 === 0 ? 0.9 : 0.3;

//       // button.innerHTML = `<div class="synth-info">${semitones}<br>${freq?.toFixed(2) || "–"}</div>`;
//       button.style.backgroundColor = `hsla(${hue}, 90%, 80%, 0.4)`;
//       button.style.visibility = visibility;

//       keyIndex++;
//     });
//   });
// }

// drawButtons();


// interface buttons

document.querySelector('#just').addEventListener('click', (e) => {
  e.preventDefault();
  e.currentTarget.innerHTML = `Just is ${just ? 'off' : 'on'}.`;
  just = !just;
})

function toggleMidiOut(e) {
  e.preventDefault();
  midiOut = !midiOut;
  e.currentTarget.innerHTML = midiOut ? `Audio out | <b>Midi out</b>` : `<b>Audio out</b> | Midi out`;
}

const midiOutDiv = document.querySelector('#midiOut');
['click', 'touchstart'].forEach(e => midiOutDiv.addEventListener(e, toggleMidiOut));

// document.querySelector('#octaves').addEventListener('click', (e) => {
//   e.preventDefault();
//   e.currentTarget.innerHTML = `Octaves are ${octaves ? 'off' : 'on'}.`;
//   octaves = !octaves;
//   calculateFreq();
// })

// document.querySelector('#scales').addEventListener('click', (e) => {
//   e.preventDefault();
//   e.currentTarget.innerHTML = `Scales are ${scaleMode ? 'off' : 'on'}.`;
//   scaleMode = !scaleMode;
//   let shift = lastPlayedNoteNumber-1;
//   scale = notesOrder.filter((_, index) => universalMajorIndexPattern.includes(index));
//   const scaledNotes = scale.map(note => (note + shift) % 12 || 12);

//   scale = scaledNotes;
//   drawButtons();
// })
