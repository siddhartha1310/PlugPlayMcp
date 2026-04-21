
import { Request, Response } from 'express';
import { query } from '../../db';

export async function submitFeedbackHandler(req: Request, res: Response) {
    try {
        const { name, email, message } = req.body;

        if (!name || !email || !message) {
            res.status(400).json({ error: 'Name, email, and message are required.' });
            return;
        }

        // Optional: User ID if authenticated
        const userId = req.user ? (req.user as any).id : null;

        await query(
            `INSERT INTO feedback (user_id, name, email, message) VALUES ($1, $2, $3, $4)`,
            [userId, name, email, message]
        );

        res.json({ success: true, message: 'Feedback submitted successfully.' });

    } catch (error: any) {
        console.error('Feedback submission error:', error);
        res.status(500).json({ error: 'Failed to submit feedback.' });
    }
}
