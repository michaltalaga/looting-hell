// Gunshot effects: muzzle flash (particles + a light pulse), a tracer,
// powder smoke at the muzzle and sparks where the shot lands.

import { Color3, Color4, Mesh, MeshBuilder, ParticleSystem, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { Atmosphere } from "./atmosphere";

interface Tracer {
  mesh: Mesh;
  life: number;
}

function burst(name: string, capacity: number, scene: Scene, atmo: Atmosphere): ParticleSystem {
  const ps = new ParticleSystem(name, capacity, scene);
  ps.particleTexture = atmo.blob;
  ps.emitter = new Vector3(0, -50, 0);
  ps.emitRate = 0;
  ps.manualEmitCount = 0;
  ps.start();
  return ps;
}

export class Effects {
  private flash: ParticleSystem;
  private smoke: ParticleSystem;
  private sparks: ParticleSystem;
  private tracers: Tracer[] = [];

  constructor(
    private scene: Scene,
    private atmo: Atmosphere,
  ) {
    this.flash = burst("muzzleFlash", 40, scene, atmo);
    this.flash.color1 = new Color4(4, 2.6, 1.2, 1);
    this.flash.color2 = new Color4(3.5, 1.8, 0.6, 1);
    this.flash.colorDead = new Color4(1, 0.3, 0, 0);
    this.flash.minSize = 0.25;
    this.flash.maxSize = 0.55;
    this.flash.minLifeTime = 0.04;
    this.flash.maxLifeTime = 0.08;
    this.flash.minEmitPower = 0;
    this.flash.maxEmitPower = 0.5;
    this.flash.blendMode = ParticleSystem.BLENDMODE_ADD;

    this.smoke = burst("gunSmoke", 120, scene, atmo);
    this.smoke.addColorGradient(0, new Color4(0.42, 0.41, 0.4, 0.35));
    this.smoke.addColorGradient(1, new Color4(0.3, 0.3, 0.3, 0));
    this.smoke.addSizeGradient(0, 0.15);
    this.smoke.addSizeGradient(1, 0.75);
    this.smoke.minLifeTime = 1.5;
    this.smoke.maxLifeTime = 3;
    this.smoke.minEmitPower = 0.2;
    this.smoke.maxEmitPower = 0.9;
    this.smoke.gravity = new Vector3(0.2, 0.15, 0.05);
    this.smoke.minInitialRotation = 0;
    this.smoke.maxInitialRotation = Math.PI * 2;
    this.smoke.blendMode = ParticleSystem.BLENDMODE_STANDARD;

    this.sparks = burst("sparks", 160, scene, atmo);
    this.sparks.color1 = new Color4(3.2, 2, 0.7, 1);
    this.sparks.color2 = new Color4(2.6, 1.2, 0.3, 1);
    this.sparks.colorDead = new Color4(1, 0.2, 0, 0);
    this.sparks.minSize = 0.02;
    this.sparks.maxSize = 0.05;
    this.sparks.minLifeTime = 0.2;
    this.sparks.maxLifeTime = 0.55;
    this.sparks.direction1 = new Vector3(-1, -0.2, -1);
    this.sparks.direction2 = new Vector3(1, 1.2, 1);
    this.sparks.minEmitPower = 2;
    this.sparks.maxEmitPower = 5;
    this.sparks.gravity = new Vector3(0, -9, 0);
    this.sparks.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    this.sparks.blendMode = ParticleSystem.BLENDMODE_ADD;

    const tracerMat = new StandardMaterial("tracer", scene);
    tracerMat.emissiveColor = new Color3(4, 3, 1.6);
    tracerMat.disableLighting = true;
    tracerMat.fogEnabled = false;
    for (let i = 0; i < 6; i++) {
      const m = MeshBuilder.CreateCylinder(`tracer${i}`, { height: 1, diameter: 0.025, tessellation: 6 }, scene);
      m.rotation.x = Math.PI / 2;
      m.bakeCurrentTransformIntoVertices();
      m.material = tracerMat;
      m.isPickable = false;
      m.setEnabled(false);
      this.tracers.push({ mesh: m, life: 0 });
    }
  }

  shot(from: Vector3, to: Vector3): void {
    const dir = to.subtract(from);
    const len = dir.length();
    dir.scaleInPlace(1 / len);

    const tracer = this.tracers.find((t) => t.life <= 0) ?? this.tracers[0];
    tracer.mesh.setEnabled(true);
    tracer.mesh.position = from.add(to).scale(0.5);
    tracer.mesh.scaling.set(1, 1, len);
    tracer.mesh.lookAt(to);
    tracer.mesh.visibility = 1;
    tracer.life = 0.09;

    this.flash.emitter = from.clone();
    this.flash.direction1 = dir.scale(0.5);
    this.flash.direction2 = dir.scale(1.5);
    this.flash.manualEmitCount = 5;

    this.smoke.emitter = from.clone();
    this.smoke.direction1 = dir.scale(0.3).add(new Vector3(-0.2, 0.1, -0.2));
    this.smoke.direction2 = dir.scale(1.2).add(new Vector3(0.2, 0.4, 0.2));
    this.smoke.manualEmitCount = 14;

    this.sparks.emitter = to.clone();
    this.sparks.manualEmitCount = 26;

    this.atmo.triggerFlash(from, 30);
  }

  update(dt: number): void {
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      t.mesh.visibility = Math.max(0, t.life / 0.09);
      if (t.life <= 0) t.mesh.setEnabled(false);
    }
  }
}
