import { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Composition,
  Img,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  registerRoot,
  staticFile,
  useCurrentFrame,
  cancelRender,
} from "remotion";
import { videoSpecSchema } from "../../lib/creative/contracts";
import type { z } from "zod";

type Spec = z.infer<typeof videoSpecSchema>;
type Props = { spec: Spec; sources: Record<string, string> };
function Scene({
  scene,
  spec,
  source,
}: {
  scene: Spec["scenes"][number];
  spec: Spec;
  source?: string;
}) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        padding: "7.4%",
        background: spec.background,
        color: spec.foreground,
        fontFamily: "DejaVu Sans, Arial, sans-serif",
        transform: `translateY(${interpolate(frame, [0, 8], [5, 0], { extrapolateRight: "clamp" })}px)`,
      }}
    >
      <div style={{ fontSize: spec.width * 0.023, color: spec.accent, letterSpacing: 2 }}>
        PRIVATE DRAFT / REVIEW REQUIRED
      </div>
      <h1
        data-fit
        style={{
          fontSize: spec.width * 0.059,
          lineHeight: 1.15,
          margin: "6% 0 3%",
          height: "20%",
          overflow: "hidden",
        }}
      >
        {scene.title}
      </h1>
      {source && (
        <Img
          src={staticFile(source)}
          style={{ width: "100%", height: "47%", objectFit: "contain" }}
        />
      )}
      {!source && (
        <div style={{ flex: 1, borderTop: `3px solid ${spec.accent}`, marginTop: "5%" }} />
      )}
      <p
        data-fit
        style={{
          fontSize: spec.width * 0.036,
          lineHeight: 1.4,
          margin: "5% 0 0",
          height: "22%",
          overflow: "hidden",
        }}
      >
        {scene.caption}
      </p>
    </AbsoluteFill>
  );
}
function ProductDemo({ spec: raw, sources }: Props) {
  const spec = videoSpecSchema.parse(raw);
  const [fontHandle] = useState(() => delayRender("Waiting for local fonts"));
  useEffect(() => {
    void document.fonts.ready.then(() => {
      for (const element of document.querySelectorAll<HTMLElement>("[data-fit]")) {
        if (
          element.scrollHeight > element.clientHeight + 1 ||
          element.scrollWidth > element.clientWidth + 1
        ) {
          cancelRender(new Error("Text does not fit. Shorten the draft before rendering."));
          return;
        }
      }
      continueRender(fontHandle);
    });
  }, [fontHandle]);
  return (
    <AbsoluteFill>
      {spec.scenes.map((scene, index) => {
        const from = spec.scenes
          .slice(0, index)
          .reduce((frames, prior) => frames + prior.seconds * spec.fps, 0);
        return (
          <Sequence key={index} from={from} durationInFrames={scene.seconds * spec.fps}>
            <Scene
              scene={scene}
              spec={spec}
              source={scene.sourceAssetId ? sources[scene.sourceAssetId] : undefined}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
const defaults: Props = {
  spec: {
    engine: "remotion",
    template: "product-demo.v1",
    width: 1080,
    height: 1920,
    fps: 30,
    background: "#FDFCF8",
    foreground: "#18271D",
    accent: "#5D7052",
    scenes: [
      {
        title: "Private demonstration",
        caption: "Attach an authorized product capture before using this as product evidence.",
        seconds: 5,
        sourceAssetId: null,
      },
      {
        title: "Review before export",
        caption: "Rendering is not publication approval.",
        seconds: 5,
        sourceAssetId: null,
      },
    ],
  },
  sources: {},
};
function Root() {
  return (
    <Composition
      id="ProductDemo"
      component={ProductDemo}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={300}
      defaultProps={defaults}
      calculateMetadata={({ props }) => {
        const spec = videoSpecSchema.parse(props.spec);
        return {
          width: spec.width,
          height: spec.height,
          fps: spec.fps,
          durationInFrames: spec.scenes.reduce((n, s) => n + s.seconds * spec.fps, 0),
        };
      }}
    />
  );
}
registerRoot(Root);
