import { programChoiceName } from "../../catalogue/describe.ts";
import type { ProgramPack } from "../../model/program.ts";
import { useOwnPacks } from "../own-packs.ts";

type Props = {
	/** The programs there are, once their file has loaded: none until then. */
	programs: readonly ProgramPack[];
	/** The app's clock: the day an end date is told from (UTC, as in a report). */
	now: () => Date;
	/** The id chosen, empty for none. */
	value: string;
	onChange: (id: string) => void;
};

/**
 * Which program's own rules are checked as well as the universal ones: one of the programs there
 * are (an ended one says so in its name, a running one that closes within two months says when), or
 * a pack the person made. Until what is needed to name the one chosen before has loaded the choice
 * waits; an id no pack has (one that was removed) reads as no program.
 */
export function ProgramChoice({ programs, now, value, onChange }: Props) {
	const today = now().toISOString().slice(0, 10);
	const own = useOwnPacks();
	const known = [...programs, ...own.packs].some((pack) => pack.id === value);
	const loading =
		value !== "" && !known && (programs.length === 0 || own.loading);
	const chosen = known ? value : "";
	return (
		<>
			<label>
				Program rules (optional)
				<select
					value={chosen}
					disabled={loading}
					aria-describedby="program-hint"
					onChange={(event) => onChange(event.currentTarget.value)}
				>
					<option value="">
						{loading
							? "Loading the programs…"
							: "None: the universal rules only"}
					</option>
					{programs.map((pack) => (
						<option key={pack.id} value={pack.id}>
							{programChoiceName(pack, today)}
						</option>
					))}
					{own.packs.length > 0 ? (
						<optgroup label="Your packs">
							{own.packs.map((pack) => (
								<option key={pack.id} value={pack.id}>
									{pack.name}
								</option>
							))}
						</optgroup>
					) : null}
				</select>
			</label>
			<p id="program-hint" class="small">
				Also checks the rules of one program, shown under its name.
			</p>
		</>
	);
}
