<!--
    The clip (comparison mode design, decisions 1, 2 and 4): the user's own recording, opened from disk and never
    uploaded, shown at `time`, mirrored where the stroke plays right to left, with a layer that takes the user's marks
    in the video's intrinsic pixels and draws them.
-->
<script lang="ts">
    import type { Drawn, Point } from "./calibrate";

    interface Props {
        src: string;
        time: number;
        mirror: boolean;
        marks: readonly Drawn[];
        onpick: (p: Point) => void;
        onmeta: (meta: { width: number; height: number; duration: number }) => void;
        displayed: { width: number; height: number };
    }
    let { src, time, mirror, marks, onpick, onmeta, displayed = $bindable() }: Props = $props();

    let video: HTMLVideoElement | undefined = $state();
    let layer: HTMLCanvasElement | undefined = $state();
    let seeked = $state(0);

    $effect(() => {
        if (video !== undefined && Math.abs(video.currentTime - time) > 1e-4) {
            video.currentTime = time;
        }
    });

    $effect(() => {
        if (video === undefined) return;
        const observer = new ResizeObserver(() => {
            const box = video?.getBoundingClientRect();
            displayed = { width: box?.width ?? 0, height: box?.height ?? 0 };
        });
        observer.observe(video);
        return () => observer.disconnect();
    });

    $effect(() => {
        void seeked;
        if (layer === undefined || video === undefined || video.videoWidth === 0) return;
        const { width, height } = displayed;
        const ratio = window.devicePixelRatio || 1;
        layer.width = Math.round(width * ratio);
        layer.height = Math.round(height * ratio);
        const ctx = layer.getContext("2d") as CanvasRenderingContext2D;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, width, height);
        const k = width / video.videoWidth;
        for (const m of marks) {
            ctx.strokeStyle = m.colour;
            ctx.lineWidth = 1.5;
            const [x, y] = [m.p.x * k, m.p.y * k];
            ctx.beginPath();
            ctx.moveTo(x - 6, y);
            ctx.lineTo(x + 6, y);
            ctx.moveTo(x, y - 6);
            ctx.lineTo(x, y + 6);
            ctx.stroke();
        }
    });

    function pick(event: MouseEvent): void {
        if (layer === undefined || video === undefined || video.videoWidth === 0) return;
        const box = layer.getBoundingClientRect();
        const local = mirror ? box.right - event.clientX : event.clientX - box.left;
        const k = video.videoWidth / box.width;
        onpick({ x: local * k, y: (event.clientY - box.top) * k });
    }
</script>

<div class="clip" class:mirror>
    <video
        bind:this={video}
        {src}
        muted
        playsinline
        preload="auto"
        onloadedmetadata={() =>
            video !== undefined &&
            onmeta({ width: video.videoWidth, height: video.videoHeight, duration: video.duration })}
        onseeked={() => (seeked += 1)}
    ></video>
    <canvas bind:this={layer} onclick={pick} data-testid="clip-marks" aria-label="The clip's marks"></canvas>
</div>

<style>
    .clip {
        position: relative;
        display: inline-block;
        width: 100%;
    }
    .clip.mirror {
        transform: scaleX(-1);
    }
    video {
        display: block;
        width: 100%;
        height: auto;
    }
    canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        cursor: crosshair;
    }
</style>
