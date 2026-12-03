import { OB11EmitEventContent } from './index';
import { Request, Response } from 'express';
import { OB11HttpServerAdapter } from './http-server';

export class OB11HttpSSEServerAdapter extends OB11HttpServerAdapter {
  private sseClients: Response[] = [];
  private keepAliveTimer: NodeJS.Timeout | null = null;

  override get isActive (): boolean {
    return this.isEnable && (this.sseClients.length > 0 || super.isActive);
  }

  override async handleRequest (req: Request, res: Response) {
    if (req.path === '/_events') {
      this.createSseSupport(req, res);
    } else {
      super.httpApiRequest(req, res, true);
    }
  }

  private removeClient (res: Response) {
    this.sseClients = this.sseClients.filter((client) => client !== res);
    if (this.sseClients.length === 0) {
      this.stopKeepAlive();
    }
  }

  private startKeepAlive () {
    if (this.keepAliveTimer) return;
    this.keepAliveTimer = setInterval(() => {
      this.sseClients.forEach((res) => {
        if (res.writableEnded || res.destroyed) {
          this.removeClient(res);
          return;
        }
        res.write(': keep-alive\n\n');
      });
    }, 30000);
    this.keepAliveTimer.unref?.();
  }

  private stopKeepAlive () {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  private async createSseSupport (req: Request, res: Response) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    this.sseClients.push(res);
    this.startKeepAlive();
    req.on('close', () => this.removeClient(res));
    res.on('close', () => this.removeClient(res));
    res.on('error', () => this.removeClient(res));
  }

  override async onEvent<T extends OB11EmitEventContent> (event: T) {
    super.onEvent(event);
    const payload = `data: ${JSON.stringify(event)}\n\n`;
    const dead: Response[] = [];
    const promises: Promise<void>[] = [];
    this.sseClients.forEach((res) => {
      if (res.writableEnded || res.destroyed) {
        dead.push(res);
        return;
      }
      promises.push(new Promise<void>((resolve) => {
        res.write(payload, (err) => {
          if (err) dead.push(res);
          resolve();
        });
      }));
    });
    await Promise.allSettled(promises);
    dead.forEach((res) => this.removeClient(res));
  }
}
