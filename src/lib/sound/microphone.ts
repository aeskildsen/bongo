/** Records one sound with the microphone. The microphone is open only while this runs. */
/** The longest recording, in seconds. */
export const LONGEST = 10;
/** The speaker needs this time to become silent, in milliseconds. */
const QUIET = 150;

/** A phone does not record while its sound is only for playing. */
function session(type: 'playback' | 'play-and-record'): void {
	const { audioSession } = navigator as { audioSession?: { type: string } };
	if (audioSession) audioSession.type = type;
}

async function listen(stream: MediaStream, stop: AbortSignal): Promise<Blob> {
	const recorder = new MediaRecorder(stream);
	const parts: Blob[] = [];
	recorder.ondataavailable = ({ data }) => parts.push(data);
	const ended = new Promise<void>((resolve, reject) => {
		recorder.onstop = () => resolve();
		recorder.onerror = () => reject(new Error('The recorder stopped'));
	});
	const end = () => {
		if (recorder.state !== 'inactive') recorder.stop();
	};
	recorder.start();
	const timer = setTimeout(end, LONGEST * 1000);
	stop.addEventListener('abort', end);
	if (stop.aborted) end();
	await ended;
	clearTimeout(timer);
	stop.removeEventListener('abort', end);
	return new Blob(parts, { type: recorder.mimeType });
}

/**
 * Gives what the browser recorded, or null when there is nothing. "started" is called when the
 * microphone listens. The signal ends the recording, and keeps what is there.
 */
export async function record(stop: AbortSignal, started: () => void): Promise<ArrayBuffer | null> {
	if (!navigator.mediaDevices) throw new DOMException('No microphone', 'NotFoundError');
	session('play-and-record');
	let stream: MediaStream | undefined;
	let blob: Blob;
	try {
		// These settings are for calls. They make music and strange noises sound bad.
		const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
		stream = await navigator.mediaDevices.getUserMedia({ audio });
		if (stop.aborted) return null;
		await new Promise((done) => setTimeout(done, QUIET));
		started();
		blob = await listen(stream, stop);
	} finally {
		stream?.getTracks().forEach((track) => track.stop());
		session('playback');
	}
	return blob.size ? blob.arrayBuffer() : null;
}
