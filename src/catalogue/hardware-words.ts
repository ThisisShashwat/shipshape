/**
 * Words and patterns the hardware rules look for in a README or a bill of materials, written
 * normalised (lower case, letters and digits, one space between words) like the other word lists.
 * They grow when a reviewer meets a project they miss.
 */

/** A PCB is named. */
export const pcbWords: readonly string[] = [
	"pcb",
	"pcbs",
	"printed circuit board",
	"gerber",
	"gerbers",
];

/** A word before "PCB" that says the project has none: "no PCB", "without a PCB". */
export const noPcbWords: readonly string[] = ["no", "without", "non", "not"];

/** Parts with a program on them. A README or BOM that names one needs firmware. */
export const programmableParts: readonly string[] = [
	"microcontroller",
	"mcu",
	"rp2040",
	"rp2350",
	"raspberry pi pico",
	"pico",
	"xiao",
	"esp32",
	"esp8266",
	"arduino",
	"atmega",
	"attiny",
	"stm32",
	"nrf52",
	"teensy",
	"samd21",
	"samd51",
	"pro micro",
	"promicro",
	"blue pill",
	"nice nano",
	"kb2040",
	"circuitpython",
	"micropython",
];

/** Words in `programmableParts` that name the firmware's language, not a part to buy. */
export const firmwareLanguages: readonly string[] = [
	"circuitpython",
	"micropython",
];

/**
 * A keyboard or a pad: a programmable part, but only with a PCB. The word alone could be a case or
 * a keycap set, which has no firmware.
 */
export const keyboardWords: readonly string[] = [
	"keyboard",
	"macropad",
	"macro pad",
	"keypad",
	"numpad",
];

/**
 * Other words that say there are electronics, though not a programmable part. "Solder" is left out
 * on purpose: a soldering iron also sets the heat-set inserts of a printed part, and a bill of
 * materials of a mechanical project lists one.
 */
export const electronicsWords: readonly string[] = [
	"sensor",
	"led",
	"leds",
	"neopixel",
	"ws2812",
	"resistor",
	"capacitor",
	"transistor",
	"servo",
	"stepper",
	"motor",
	"breadboard",
	"circuit",
	"wiring",
	"oled",
	"lcd",
	"buzzer",
	"relay",
];

/**
 * A 3D-printed part is named. A bare "case" is left out on purpose: "in that case" and "use case"
 * are far more common than a keyboard case, and a printed case nearly always comes with a mesh file.
 */
export const printedWords: readonly string[] = [
	"3d print",
	"3d printed",
	"3d printing",
	"3d printer",
	"enclosure",
	"printed case",
];

/** Words of 3D-print instructions: what a build section gives for a printed part. */
export const printSettingWords: readonly string[] = [
	"print settings",
	"infill",
	"layer height",
	"nozzle",
	"pla",
	"petg",
	"abs",
	"tpu",
	"supports",
	"print orientation",
];

/** Words in a picture's name or description that say it shows how the parts connect. */
export const wiringWords: readonly string[] = [
	"wiring",
	"schematic",
	"circuit",
	"diagram",
	"fritzing",
	"pinout",
];

/**
 * Parts that are usually wired to a board rather than soldered onto it. A bill of materials that
 * names one of these has something a PCB project alone does not show how to connect.
 */
export const offBoardParts: readonly string[] = [
	"battery",
	"lipo",
	"display",
	"oled",
	"lcd",
	"screen",
	"speaker",
	"buzzer",
	"motor",
	"servo",
	"stepper",
	"strip",
	"sensor",
	"antenna",
	"cable",
	"wire",
	"charger",
	"pump",
	"fan",
	"module",
];

/**
 * Words in firmware that name a part to buy: a display, a driver, a sensor. Not `led` (an
 * `LED_BUILTIN` is on the board already), not `neopixel` (`board.NEOPIXEL` is the board's own pixel;
 * a bought strip has a part number such as `WS2812B`, which the number pattern finds), and not the
 * other words of `electronicsWords`, which say a project has electronics without naming a part.
 */
export const firmwarePartWords: readonly string[] = [
	"oled",
	"lcd",
	"servo",
	"stepper",
	"buzzer",
	"relay",
	"sensor",
	"motor",
];

/**
 * Letters that start a pin, a peripheral or a button with a short number (`GPIO26`, `PIN13`, `ADC12`,
 * `SW1`): not a part. A longer number is a part again (`CH340` is a chip, `CH12` a channel).
 */
export const pinPrefixes: readonly string[] = [
	"GPIO",
	"GP",
	"PIN",
	"ADC",
	"DAC",
	"PWM",
	"UART",
	"USART",
	"SPI",
	"TWI",
	"TIM",
	"INT",
	"IRQ",
	"DMA",
	"LED",
	"SW",
	"BTN",
	"KEY",
	"ROW",
	"COL",
	"CH",
	"PORT",
];

/** Letters that start a name with a number that is a constant of the language or a standard, whatever the number: `UTF8`, `SHA256`. */
export const constantPrefixes: readonly string[] = [
	"UTF",
	"SHA",
	"AES",
	"MD",
	"CRC",
	"RGB",
	"RTC",
];

/** The longest number a pin or a button has: `GPIO26` and `PIN13` are pins, `CH340` is not. */
export const pinNumberDigits = 2;

/**
 * What a C, C++ or Rust file includes when it is firmware for a microcontroller: the SDK of a
 * chip family or a framework. A program for a computer includes none of these.
 */
export const mcuSdkPatterns: readonly RegExp[] = [
	/#\s*include\s*[<"]Arduino\.h[>"]/i,
	/#\s*include\s*[<"]pico\//,
	/#\s*include\s*[<"]hardware\/[a-z_]+\.h[>"]/,
	/#\s*include\s*[<"](?:stm32|esp_|driver\/|freertos\/|avr\/|nrf|zephyr\/|mbed|cmsis|ch32|samd)/i,
	/#\s*include\s*[<"](?:util\/delay|msp430|xc\.h|pic)/i,
	/#\s*include\s*[<"](?:qmk|quantum|keymap_)/i,
	/\buse\s+(?:rp2040_hal|rp235x_hal|embassy_\w+|esp_hal|esp_idf_\w+|cortex_m\w*|stm32\w*|nrf\w*|avr_hal\w*|embedded_hal|arduino_hal|rp_pico|atsamd_hal)\b/,
	/#!\[no_std\]/,
	/#!\[no_main\]/,
];

/** What a Python script imports when it runs on a board with CircuitPython or MicroPython. */
export const boardPythonPatterns: readonly RegExp[] = [
	/^\s*(?:import|from)\s+(?:machine|board|digitalio|analogio|busio|microcontroller|neopixel|rp2|utime|pwmio|usb_hid|supervisor)\b/m,
];
