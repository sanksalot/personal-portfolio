/* Open-source contributions: the one place to add them.
   Used by the Open source section on the home page (latest few) and by
   opensource.html (all of them). Order does not matter; newest shows first.

   repo:   "owner/name" on GitHub
   pr:     pull request number
   merged: "YYYY-MM-DD"
   status: "wip" for work in progress (no pr/merged yet; drawn hollow, at the top).
           Once it merges, drop status and fill in pr and merged.
   title:  what it does, in plain words
   desc:   one or two plain sentences
*/
window.OSS = {
  /* optional one-liners about each repo, shown when hovering its name */
  repos: {
    'open-edge-platform/physical-ai-studio':
      'Intel’s open-source app for recording robot demos, training policies and deploying them.',
    'kornia/kornia-slam':
      'Real-time visual-inertial SLAM in Rust, built on kornia-rs.'
  },

  prs: [
    { repo: 'kornia/kornia-slam', status: 'wip',
      title: 'Contributing to kornia-slam',
      desc: 'Kornia’s real-time SLAM in Rust, using a camera and an IMU together. Getting set up and picking a first issue with the maintainers.' },

    { repo: 'open-edge-platform/physical-ai-studio', pr: 1552, merged: '2026-12-10',
      title: 'ACT policies can run on the NPU',
      desc: 'Intel laptops have a small low-power AI chip (the NPU). I tested that ACT robot policies run on it (about 8 ms per step) and made the app offer it for them.' },

    { repo: 'open-edge-platform/physical-ai-studio', pr: 1551, merged: '2026-12-10',
      title: 'Cloud training on Modal starts reliably',
      desc: 'Training jobs sent to cloud GPUs failed because their settings got lost on the way. Now they are built into the training image. Found while training at the ERH hackathon.' }
  ]
};
