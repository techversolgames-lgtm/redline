import type { Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D } from "three";
import { STYLES } from "../config/product";
import { COLOR_FIELDS, choiceFor } from "../config/colors";
import type { ColorChoice, ColorSlot, Configuration } from "../features/configurator/types";
import { swatchTexture } from "./swatchTextures";

function paint(material: MeshStandardMaterial, choice: ColorChoice, finish: "leather" | "thread" | "color") {
  const textured = finish === "leather" && Boolean(choice.texture);
  material.color.set(textured ? "#ffffff" : choice.hex);
  if (finish === "leather") {
    // Match original swatch default — lower values blow up Cognac pebble grain.
    const map = textured ? swatchTexture(choice.texture!, 1.75) : null;
    material.map = map;
    material.bumpMap = map;
    material.bumpScale = map ? 0.02 : 0;
  }
  if (finish === "thread") {
    material.map = null;
    material.bumpMap = null;
    material.emissive?.set("#000000");
    material.emissiveMap = null;
  }
  if (finish === "color") {
    material.needsUpdate = true;
    return;
  }
  material.metalness = 0;
  material.metalnessMap = null;
  material.envMapIntensity = textured ? 0.1 : finish === "leather" ? 0.22 : 0.12;
  material.roughness = textured ? 0.9 : finish === "leather" ? 0.42 : 0.38;
  const physical = material as MeshPhysicalMaterial;
  if (physical.sheen !== undefined) {
    physical.sheen = textured ? 0 : finish === "leather" ? 0.12 : 0;
    physical.sheenRoughness = 0.65;
    physical.sheenColor.set("#ffffff");
    physical.clearcoat = textured ? 0 : finish === "leather" ? 0.04 : 0;
  }
  material.needsUpdate = true;
}

function tint(mesh: Mesh, choice: ColorChoice, finish: "leather" | "thread" | "color") {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const material of materials) paint(material as MeshStandardMaterial, choice, finish);
}

function tintMaterial(root: Object3D, materialName: string, choice: ColorChoice) {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      const standard = material as MeshStandardMaterial;
      if (material.name === materialName && standard.color) paint(standard, choice, "color");
    }
  });
}
function tintNamed(root: Object3D, name: string, choice: ColorChoice, finish: "leather" | "thread" | "color") {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh && mesh.name === name) tint(mesh, choice, finish);
  });
}

function tone(configuration: Configuration, slot: ColorSlot, preview: { slot: ColorSlot; value: string } | null) {
  if (preview?.slot === slot) {
    return choiceFor({ ...configuration, [COLOR_FIELDS[slot]]: preview.value }, slot);
  }
  return choiceFor(configuration, slot);
}

export function applyConfiguration(
  root: Object3D,
  configuration: Configuration,
  preview: { slot: ColorSlot; value: string } | null = null,
) {
  const primary = tone(configuration, "primary", preview);
  const secondary = tone(configuration, "secondary", preview);
  const thread = tone(configuration, "thread", preview);
  const threadAccent = tone(configuration, "threadAccent", preview);
  const accent = tone(configuration, "accent", preview);
  const ivoryGrip = tone(configuration, "ivoryGrip", preview);
  const ivoryPattern = tone(configuration, "ivoryPattern", preview);
  const billetMetal = tone(configuration, "billetMetal", preview);
  const billetGroove = tone(configuration, "billetGroove", preview);
  const twinGrip = tone(configuration, "twinGrip", preview);
  const twinLeft = tone(configuration, "twinLeft", preview);
  const twinRight = tone(configuration, "twinRight", preview);
  const twinPattern = tone(configuration, "twinPattern", preview);

  STYLES.forEach((style) => {
    const group = root.getObjectByName(`style:${style.id}`);
    if (!group) return;
    group.visible = style.id === configuration.style;
    tintNamed(group, "Leather_Main", primary, "leather");
    tintNamed(group, "Leather_Accent", secondary, "leather");
    tintNamed(group, "Thread_Main", thread, "thread");
    tintNamed(group, "Thread_On_Main", thread, "thread");
    tintNamed(group, "Thread_On_Accent", threadAccent, "thread");
    tintNamed(group, "Stripe", accent, "leather");
    tintNamed(group, "Stripe_Left", accent, "leather");
    tintNamed(group, "Stripe_Right", accent, "leather");
    tintNamed(group, "Piping", accent, "leather");
    tintNamed(group, "Grip", tone(configuration, "grip", preview), "color");
    tintNamed(group, "Metal", tone(configuration, "metal", preview), "color");
    tintNamed(group, "Button", tone(configuration, "button", preview), "color");
    tintNamed(group, "Trim", tone(configuration, "trim", preview), "color");
    // Piping boots have no decorative seam stitching.
    const hasPiping = Boolean(group.getObjectByName("Piping"));
    for (const name of ["Thread_Main", "Thread_On_Main", "Thread_On_Accent"]) {
      const mesh = group.getObjectByName(name);
      if (mesh) mesh.visible = !hasPiping;
    }
  });

  const knobColors: Record<string, [string, ColorChoice][]> = {
    ivory: [
      ["Knob_Body", ivoryGrip],
      ["Knob_Markings", ivoryPattern],
    ],
    billet: [
      ["Knob_Metal", billetMetal],
      ["Knob_Grooves", billetGroove],
    ],
    twin: [
      ["Knob_Body", twinGrip],
      ["Knob_Stripe_Left", twinLeft],
      ["Knob_Stripe_Right", twinRight],
      ["Knob_Markings", twinPattern],
    ],
  };

  root.traverse((object) => {
    if (object.name !== "GearKnob") return;
    for (const [materialName, choice] of knobColors[configuration.knob]) {
      tintMaterial(object, materialName, choice);
    }
  });
}
