import mqtt from 'mqtt';
import type { Logger } from 'pino';

export interface MqttPublisherOptions {
  logger: Logger;
}

/** mqtt.js sometimes emits `Error` with an empty `message`; never propagate that blindly. */
function normalizeMqttConnectFailure(raw: unknown): Error {
  if (raw instanceof Error) {
    const any = raw as NodeJS.ErrnoException & { code?: string };
    const parts: string[] = [];
    if (raw.message?.trim()) parts.push(raw.message.trim());
    if (any.code && !parts.some((p) => p.includes(String(any.code)))) parts.push(String(any.code));
    if (any.errno != null && Number.isFinite(any.errno)) parts.push(`errno=${any.errno}`);
    if (parts.length) return parts.join(' ') === raw.message.trim() ? raw : new Error(parts.join(' '), { cause: raw });
    return new Error('MQTT broker error (client gave no message; check host, port, auth, and firewall)', {
      cause: raw,
    });
  }
  if (raw != null && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const msg = [o.message, o.code, o.reason]
      .map((x) => (typeof x === 'string' ? x : null))
      .filter(Boolean)
      .join(' ');
    return new Error(msg || 'MQTT connection failed');
  }
  return new Error(raw != null ? String(raw) : 'MQTT connection failed');
}

export class MqttPublisher {
  private client: mqtt.MqttClient | null = null;
  private readonly logger: Logger;

  constructor({ logger }: MqttPublisherOptions) {
    this.logger = logger;
  }

  getBrokerUrl(): string {
    const host = process.env.MQTT_HOST || 'localhost';
    const port = Number(process.env.MQTT_PORT) || 1883;
    return `mqtt://${host}:${port}`;
  }

  async connect(): Promise<void> {
    if (this.client?.connected) return;

    const brokerUrl = this.getBrokerUrl();
    const options: mqtt.IClientOptions = {
      reconnectPeriod: 5000,
      connectTimeout: 10_000,
      /** Most Mosquitto / Home Assistant brokers speak MQTT 3.1.1; avoids odd v5 handshake issues. */
      protocolVersion: 4,
      clientId: `telemetry-collector-${Date.now()}`,
    };
    const user = process.env.MQTT_USER;
    const pass = process.env.MQTT_PASS;
    if (user) options.username = user;
    if (pass) options.password = pass;

    await new Promise<void>((resolve, reject) => {
      const c = mqtt.connect(brokerUrl, options);
      this.client = c;
      let settled = false;

      function cleanupListeners(): void {
        c.removeListener('connect', onConnect);
        c.removeListener('error', onError);
        c.removeListener('end', onEnd);
      }

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanupListeners();
        try {
          c.end(true);
        } catch {
          /* ignore */
        }
        this.client = null;
        reject(
          new Error(
            `MQTT connect timeout after 20s (${brokerUrl}). Broker reachable? Correct MQTT_USER/MQTT_PASS?`,
          ),
        );
      }, 20_000);

      const fail = (err: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanupListeners();
        try {
          c.end(true);
        } catch {
          /* ignore */
        }
        this.client = null;
        reject(normalizeMqttConnectFailure(err));
      };

      const onError = (err: unknown) => {
        fail(err);
      };

      const onEnd = () => {
        fail(new Error('MQTT socket closed before CONNACK (refused credentials, wrong port, or TLS mismatch?)'));
      };

      const onConnect = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanupListeners();
        this.logger.info({ msg: 'Collector MQTT connected', brokerUrl });
        resolve();
      };

      c.once('connect', onConnect);
      c.once('error', onError);
      c.once('end', onEnd);
    });
  }

  publishJson(topic: string, payload: Record<string, unknown>, qos: 0 | 1 | 2 = 1): void {
    if (!this.client?.connected) {
      this.logger.warn({ msg: 'MQTT publish skipped (not connected)', topic });
      return;
    }
    const body = JSON.stringify(payload);
    this.client.publish(topic, body, { qos }, (err) => {
      if (err) {
        this.logger.warn({ msg: 'MQTT publish failed', topic, err: err.message });
      }
    });
  }

  async disconnect(): Promise<void> {
    if (!this.client) return;
    await new Promise<void>((resolve) => {
      this.client!.end(false, {}, () => resolve());
    });
    this.client = null;
  }
}
