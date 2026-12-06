import alasql from 'alasql';

export interface ExecutionOutcome {
  mode: 'browser-js' | 'browser-sql' | 'browser-html' | 'ai-simulated';
  stdout: string;
  stderr: string;
  tableRows?: Record<string, unknown>[];
  executionTimeMs: number;
}

export function runJavaScriptInWorker(code: string, timeoutMs = 2500): Promise<ExecutionOutcome> {
  const start = performance.now();
  return new Promise((resolve) => {
    const workerSource = `
      self.onmessage = function(e) {
        const logs = [];
        const customConsole = {
          log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
          error: (...args) => logs.push('[stderr] ' + args.map(String).join(' ')),
          warn: (...args) => logs.push('[warn] ' + args.map(String).join(' ')),
        };
        try {
          const fn = new Function('console', e.data);
          const result = fn(customConsole);
          if (result !== undefined) {
            logs.push('=> ' + (typeof result === 'object' ? JSON.stringify(result) : String(result)));
          }
          self.postMessage({ stdout: logs.join('\\n'), stderr: '' });
        } catch (err) {
          self.postMessage({ stdout: logs.join('\\n'), stderr: err && err.message ? err.message : String(err) });
        }
      };
    `;
    const blob = new Blob([workerSource], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        mode: 'browser-js',
        stdout: '',
        stderr: `Execution timed out after ${timeoutMs}ms (possible infinite loop).`,
        executionTimeMs: Math.round(performance.now() - start),
      });
    }, timeoutMs);

    worker.onmessage = (ev) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        mode: 'browser-js',
        stdout: ev.data.stdout || '(Program finished with no output)',
        stderr: ev.data.stderr || '',
        executionTimeMs: Math.round(performance.now() - start),
      });
    };

    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        mode: 'browser-js',
        stdout: '',
        stderr: err.message || 'Worker runtime error',
        executionTimeMs: Math.round(performance.now() - start),
      });
    };

    worker.postMessage(code);
  });
}

export function runSqlInBrowser(sqlScript: string): ExecutionOutcome {
  const start = performance.now();
  try {
    const dbName = `aevia_sandbox_${Date.now()}`;
    alasql(`CREATE DATABASE ${dbName}; USE ${dbName};`);
    alasql(`
      CREATE TABLE Students (id INT, name STRING, branch STRING, semester INT, cgpa NUMBER);
      INSERT INTO Students VALUES
        (1, 'Aarav Sharma', 'CSE', 4, 8.7),
        (2, 'Priya Nair', 'IT', 4, 9.1),
        (3, 'Rohan Verma', 'CSE', 6, 8.2),
        (4, 'Neha Gupta', 'AI & ML', 2, 9.4);
      CREATE TABLE Courses (code STRING, title STRING, credits INT);
      INSERT INTO Courses VALUES
        ('CS301', 'Data Structures in C', 4),
        ('CS402', 'Database Management Systems', 4),
        ('CS501', 'Python for Machine Learning', 3);
    `);

    const statements = sqlScript
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    let lastRows: Record<string, unknown>[] | undefined;
    const outputLines: string[] = [];

    for (const stmt of statements) {
      const res = alasql(stmt);
      if (Array.isArray(res)) {
        lastRows = res as Record<string, unknown>[];
        outputLines.push(`Query returned ${res.length} row(s).`);
      } else {
        outputLines.push(`Statement executed (${JSON.stringify(res)}).`);
      }
    }

    alasql(`DROP DATABASE ${dbName};`);

    return {
      mode: 'browser-sql',
      stdout:
        lastRows && lastRows.length > 0
          ? JSON.stringify(lastRows, null, 2)
          : outputLines.join('\n') || 'SQL executed cleanly.',
      stderr: '',
      tableRows: lastRows,
      executionTimeMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    return {
      mode: 'browser-sql',
      stdout: '',
      stderr: err instanceof Error ? err.message : String(err),
      executionTimeMs: Math.round(performance.now() - start),
    };
  }
}
