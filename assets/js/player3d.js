// The task player's 3D view: the demonstration in one pane, the robot's rollout in the other, with one
// clock and one viewpoint. Loaded when a visitor first asks for 3D. scene3d.js, which draws a scene, is
// DexRetargetBench's viewer, unchanged.
import { Scene3D } from "./scene3d.js";

const robots = new Map(); // address -> promise of the robot's [robot.json, robot.bin.gz]

async function read(address, as) {
  const response = await fetch(address);
  if (!response.ok) throw new Error(response.status + " " + address);
  return response[as]();
}

function robotAsset(address) {
  if (!robots.has(address)) {
    const asset = Promise.all([read(address + "/robot.json", "json"), read(address + "/robot.bin.gz", "arrayBuffer")]);
    asset.catch(() => robots.delete(address));
    robots.set(address, asset);
  }
  return robots.get(address);
}

// Draws a task's scene in host: the demonstration, or a rollout ({ track, robot }: addresses) in its place.
export async function openScene(host, base, directory, rollout) {
  const view = new Scene3D(host, { traceAfter: Infinity }); // never path trace: two views run at once
  try {
    await view.load(base, directory);
    if (rollout) {
      const [track, trackData, [robot, robotData]] = await Promise.all([
        read(rollout.track + ".json", "json"),
        read(rollout.track + ".bin.gz", "arrayBuffer"),
        robotAsset(rollout.robot),
      ]);
      // A track recorded on another build of the task names the page's task it was checked against.
      if (track.source.page_task_id) track.source.task_id = track.source.page_task_id;
      const hidden = [1, 1, 1, 0];
      await view.showRollout({ track, trackData, robot, robotData, references: { object: hidden, human_hand: hidden } });
      view.setReferences(false);
    }
  } catch (error) {
    view.dispose();
    throw error;
  }
  return view;
}

// Turning one view turns the others; a double click puts all back.
export function linkViews(views) {
  let following = false;
  views.forEach(function (view) {
    view.controls.addEventListener("change", function () {
      if (following) return;
      following = true;
      views.forEach(function (other) {
        if (other === view) return;
        other.camera.position.copy(view.camera.position);
        other.controls.target.copy(view.controls.target);
        other.controls.update();
      });
      following = false;
    });
    view.renderer.domElement.addEventListener("dblclick", () => view.resetView());
  });
}
