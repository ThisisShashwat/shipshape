import { describe, expect, it } from "vitest";
import { isStartStep } from "./readme-start.ts";

// Every step here is hand-made (synthetic), in the shapes of the set-up lists of add-ons and apps.
describe("isStartStep", () => {
	it.each([
		"Install the add-on and start it.",
		"Install Acme Sync, then select Start → Open Web UI.",
		"Press Start, switch on Show in sidebar, and open the panel.",
		"Find Acme in the store, click Install, then Start.",
		"Start the app.",
		"Start the Acme Sync add-on and wait a minute.",
		"Download the AppImage, make it executable, then launch it.",
		"Launch the application and sign in.",
		"Install it, enable Watchdog, start it.",
		"Click Start in the toolbar.",
		"Tap Launch on the home screen.",
		"Run the app on an Android device or emulator.",
		"Run the Acme Sync add-on and wait a minute.",
		"Run the server.",
		"Build the image, then run the container.",
	])("%s is a step that starts the project", (step) => {
		expect(isStartStep(step)).toBe(true);
	});

	it.each([
		"Open the Start menu and search for Terminal.",
		"Start by installing Node.js 22 or newer.",
		"Start with a fresh checkout of the repository.",
		"Click Start page in the sidebar to see the list.",
		"Install the dependencies to get started.",
		"Download the installer and run it.",
		"Run the tests with the command below.",
		"Open Open WebUI and pick a model.",
		"Add the repository, then install the app.",
		"Set the port to 8080 before you restart the server.",
		"Stop the container, then remove it.",
		"Run the app tests with npm test.",
		"Run the server's test suite before you push.",
		"Run the setup script for the app.",
		"Run the migrations on the server.",
	])("%s is not", (step) => {
		expect(isStartStep(step)).toBe(false);
	});
});
