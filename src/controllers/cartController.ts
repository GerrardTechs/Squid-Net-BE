import type { Request, Response } from 'express';
import * as cart from '../services/cartService.js';
import { sendSuccess } from '../utils/apiResponse.js';

type ItemRequest = Request<{ productId: string }>;

export async function getCart(req: Request, res: Response) {
  sendSuccess(res, await cart.getCart(req.user!.id));
}
export async function addToCart(req: Request, res: Response) {
  sendSuccess(res, await cart.putItem(req.user!.id, req.body.productId, req.body.quantity, 'add'), { status: 201 });
}
export async function updateCartItem(req: ItemRequest, res: Response) {
  sendSuccess(res, await cart.putItem(req.user!.id, req.params.productId, req.body.quantity, 'set'));
}
export async function removeFromCart(req: ItemRequest, res: Response) {
  sendSuccess(res, await cart.removeItem(req.user!.id, req.params.productId));
}
export async function clearCart(req: Request, res: Response) {
  sendSuccess(res, await cart.clearCart(req.user!.id));
}
