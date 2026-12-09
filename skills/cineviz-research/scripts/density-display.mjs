// A display filter for measured cuts/minute samples. Keep each continuous run independent.
export const densityWindowSeconds = { raw: 0, moderate: 20, strong: 60 };

export function densityDisplaySeries(points, smoothing = 'moderate') {
    const runs = [];
    for (const point of points) {
        if (!Number.isFinite(point.start) || !Number.isFinite(point.end) || !Number.isFinite(point.value)) continue;
        const last = runs.at(-1);
        if (last && point.start >= last.at(-1).start && point.start <= last.at(-1).end + 0.001) last.push(point);
        else runs.push([point]);
    }
    const radius = (densityWindowSeconds[smoothing] ?? densityWindowSeconds.moderate) / 2;
    return runs.map(run => {
        if (!radius) return run;
        let left = 0, right = 0, sum = 0;
        return run.map(point => {
            while (right < run.length && run[right].start <= point.start + radius) sum += run[right++].value;
            while (left < right && run[left].start < point.start - radius) sum -= run[left++].value;
            return { ...point, value: sum / (right - left) };
        });
    });
}
