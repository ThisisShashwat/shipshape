import { picturesToLoad } from "../analyse/readme-pictures.ts";
import { readmePictureTimeoutMs } from "../catalogue/thresholds.ts";
import type { Fact } from "../model/fact.ts";
import type { ReadmeFacts } from "../model/facts.ts";
import type { ReadmePicture } from "../model/image.ts";
import { loadPicture } from "./gather-screenshot.ts";
import { at, type Reader } from "./reader.ts";
import { available, unavailable } from "./unavailable.ts";

/**
 * Load the first pictures the README shows from a web address, so that a link that is dead, or that
 * answers with a page instead of an image, is seen. They cost no GitHub quota, so the rate limit does
 * not stop them. A README that could not be read has no pictures to load: the fact says so with the
 * README's own reason. Each picture keeps its own result, a failure included.
 */
export async function readReadmePictures(
	reader: Reader,
	readme: Fact<ReadmeFacts>,
): Promise<Fact<ReadmePicture[]>> {
	const here = at("Pictures in the README", readme.source.url);
	if (!readme.ok) return unavailable(readme.why, here, reader.now);
	const pictures = await Promise.all(
		picturesToLoad(readme.value.summary.images).map(
			async ({ src, address }): Promise<ReadmePicture> => ({
				src,
				load: await loadPicture(
					reader,
					address,
					"Picture in the README",
					"picture link",
					{ timeoutMs: readmePictureTimeoutMs },
				),
			}),
		),
	);
	return available(pictures, here, reader.now);
}
