import {
  getQuickJS,
  QuickJSWASMModule,
  shouldInterruptAfterDeadline,
} from "quickjs-emscripten";

const DEFAULT_SANDBOX_TIMEOUT_MS = 30_000;

let quickJSReady: Promise<QuickJSWASMModule> | null = null;

const getRuntime = () => {
  if (!quickJSReady) {
    quickJSReady = getQuickJS();
  }
  return quickJSReady;
};

export const executeInSandbox = async (
  code: string,
  variables: { name: string; value: any }[],
  options?: { timeout?: number; memoryMB?: number },
): Promise<[any, Error | null]> => {
  const QuickJS = await getRuntime();
  const runtime = QuickJS.newRuntime();
  runtime.setMemoryLimit((options?.memoryMB || 15) * 1024 * 1024);
  runtime.setMaxStackSize(1024 * 1024);

  const timeout = options?.timeout || DEFAULT_SANDBOX_TIMEOUT_MS;
  const deadline = Date.now() + timeout;
  runtime.setInterruptHandler(shouldInterruptAfterDeadline(deadline));

  const vm = runtime.newContext();

  try {
    for (const variable of variables) {
      const result = vm.evalCode(
        `var ${variable.name} = ${JSON.stringify(variable.value)};`,
      );
      if (result.error) {
        const msg = vm.dump(result.error);
        result.error.dispose();
        throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
      }
      result.value.dispose();
    }

    const result = vm.evalCode(`(function() { ${code} })()`);
    if (result.error) {
      const msg = vm.dump(result.error);
      result.error.dispose();
      throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
    }

    const value = vm.dump(result.value);
    result.value.dispose();
    return [value, null];
  } catch (err: any) {
    if (Date.now() >= deadline) {
      return [
        null,
        new Error(`Code stopped: it ran longer than ${timeout / 1000} seconds`),
      ];
    }
    return [null, err];
  } finally {
    vm.dispose();
    runtime.dispose();
  }
};
