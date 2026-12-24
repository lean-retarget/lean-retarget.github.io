// The page's data: the robots and the 50 tasks of DexRetargetBench (set 1, v0.4). main.js draws them.
// A rollout's files are found by the task's key, <dataset>-<number>: see tools/add_clip.sh. A task without a
// title is shown as its dataset and number.
window.LR = {
  // The robots the player can switch between. The key is also the role in the clips' file names.
  robots: [
    { key: "sharpa", name: "Sharpa Wave", model: "https://dexretargetbench.github.io/assets/media/web3d/robots/vw_free_sharpa_wave" },
    { key: "wuji", name: "Wuji Hand", model: "assets/media/robots/vw_free_wuji_hand2_2" }, // not exported yet
  ],

  // The demonstrations' clips, read from the benchmark's page.
  humans: "https://dexretargetbench.github.io/assets/media/human",

  // The tasks' 3D scenes, read from the benchmark's page; `model` above is a robot's 3D asset.
  scenes: "https://dexretargetbench.github.io/assets/media/web3d",

  // The cases the page opens with, in this order: pairs of square clips in assets/media/cases/.
  cases: ["oakink2-02", "arctic-08", "taco-04", "dexterhand-01", "oakink2-09"],

  attributes: { b: "Bimanual", m: "Multi-object", a: "Articulated", i: "In-hand" },

  // One row of the task wall per dataset; a task is [sequence id, attributes, title].
  datasets: [
    {
      key: "arctic",
      name: "ARCTIC",
      tasks: [
        ["s01-box_use_01", "ba", "Box"],
        ["s07-capsulemachine_use_02", "ba", "Capsule machine"],
        ["s01-espressomachine_use_02", "ba", "Espresso machine"],
        ["s01-ketchup_use_02", "ba", "Ketchup"],
        ["s06-laptop_use_01_retake", "ba", "Laptop"],
        ["s04-microwave_use_02", "ba", "Microwave"],
        ["s01-mixer_use_01", "ba", "Mixer"],
        ["s07-notebook_use_01", "ba", "Open a notebook"],
        ["s10-phone_use_01_retake", "ba", "Phone"],
        ["s04-waffleiron_use_02", "ba", "Waffle iron"],
      ],
    },
    {
      key: "oakink2",
      name: "OakInk2",
      tasks: [
        ["scene_01__A003++seq__72bb97aefd7eff0c878f__2023-04-16-10-40-36__st00", "bm", ""],
        ["scene_03__A004++seq__30dbe27df1594aeb88dc__2023-04-26-19-57-17__st07", "bmi", "Cross two sticks"],
        ["scene_01__A004++seq__29b5a6c10c68857d1431__2023-04-28-19-00-55__st00", "bm", ""],
        ["scene_02__A007++seq__79e821de8b915a202231__2023-04-19-09-48-20__st01", "bm", ""],
        ["scene_02__A001++seq__fc88d84bc8391e22a7e1__2023-04-15-19-24-52__st00", "bm", ""],
        ["scene_01__A001++seq__b29ee6fc3a226cd716ec__2023-04-27-19-39-19__st00", "bm", ""],
        ["scene_01__A001++seq__b29ee6fc3a226cd716ec__2023-04-27-19-39-19__st01", "bm", ""],
        ["scene_03__A004++seq__20aed35da30d4b869590__2023-04-22-18-45-27__st00", "bm", ""],
        ["scene_01__A005++seq__529d7c756240d5a9d5b3__2023-04-24-18-30-05__st06", "mai", "Lift a tray"],
        ["scene_04__A005++seq__5d49e661a8fd8b21f4e1__2023-04-25-20-21-13__st03", "bm", ""],
      ],
    },
    {
      key: "taco",
      name: "TACO",
      tasks: [
        ["seq_20230930_121", "bm", ""],
        ["seq_20231103_190", "bm", ""],
        ["seq_20231002_063", "bm", ""],
        ["seq_20231005_018", "bmi", "Pan and spatula"],
        ["seq_20231031_116", "bm", ""],
        ["seq_20231103_139", "bm", ""],
        ["seq_20231031_174", "bm", ""],
        ["seq_20231104_133", "b", ""],
        ["seq_20231010_188", "bm", ""],
        ["seq_20231020_088", "bm", ""],
      ],
    },
    {
      key: "hot3d",
      name: "HOT3D",
      tasks: [
        ["P0001_8d136980_seg016", "b", ""],
        ["P0001_9b6feab7_seg017", "b", ""],
        ["P0001_a9d6c83d_seg017", "b", ""],
        ["P0001_b2bcbe28_seg015", "b", ""],
        ["P0003_ebdc6ff7_seg001", "b", ""],
        ["P0010_086ff32a_seg002", "b", ""],
        ["P0011_cd22f5e0_seg006", "b", ""],
        ["P0013_a2b36677_seg007", "b", ""],
        ["P0018_a74d82ff_seg010", "b", ""],
        ["P0018_3271b3c2_seg004", "b", ""],
      ],
    },
    {
      key: "dexterhand",
      name: "DexterHand",
      tasks: [
        ["Cuboid_00_16200", "i", "Turn a cuboid"],
        ["Cuboid_01_5880", "i", "Cuboid"],
        ["Cuboid_01_35430", "i", "Cuboid"],
        ["Cuboid_02_4890", "i", "Cuboid"],
        ["Cylinder_00_15030", "i", "Cylinder"],
        ["Plate_00_12810", "i", "Plate"],
        ["Plate_00_29910", "i", "Plate"],
        ["Prism_00_5640", "i", "Prism"],
        ["Ring_00_7440", "i", "Ring"],
        ["Ring_00_11700", "i", "Ring"],
      ],
    },
  ],
};
