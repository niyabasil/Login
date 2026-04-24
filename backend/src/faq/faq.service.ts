import { Injectable } from '@nestjs/common';
import { pool } from '../db';

@Injectable()
export class FaqService {
  // Create Group
  async createGroup(body: any) {
    const { title } = body;

    const result = await pool.query(
      'INSERT INTO faq_groups (title) VALUES ($1) RETURNING *',
      [title],
    );

    return result.rows[0];
  }

  // Add FAQ
  async addFaq(body: any) {
    const { group_title, question, answer, media_url } = body;

    // Check if group exists by title
    const groupCheck = await pool.query(
      'SELECT * FROM faq_groups WHERE title = $1',
      [group_title],
    );

    let finalGroupId;

    // If not exists → create new group
    if (groupCheck.rows.length > 0) {
      finalGroupId = groupCheck.rows[0].id;
    } else {
      const newGroup = await pool.query(
        'INSERT INTO faq_groups (title) VALUES ($1) RETURNING id',
        [group_title],
      );

      finalGroupId = newGroup.rows[0].id;
    }

    // Insert FAQ
    await pool.query(
      'INSERT INTO faqs (group_id, question, answer, media_url) VALUES ($1, $2, $3, $4)',
      [finalGroupId, question, answer, media_url],
    );

    return { success: true, message: 'FAQ added successfully' };
  }

  // Get FAQs
  async getFaqs() {
    const result = await pool.query(`
      SELECT faqs.*, faq_groups.title 
      FROM faqs
      JOIN faq_groups ON faqs.group_id = faq_groups.id
      ORDER BY faq_groups.id, faqs.id ASC
    `);

    return result.rows;
  }

  // Update FAQ
  async updateFaq(id: string, body: any) {
    const { group_title, question, answer, media_url } = body;

    const groupCheck = await pool.query(
      'SELECT * FROM faq_groups WHERE title = $1',
      [group_title],
    );

    let groupId;

    if (groupCheck.rows.length > 0) {
      groupId = groupCheck.rows[0].id;
    } else {
      const newGroup = await pool.query(
        'INSERT INTO faq_groups (title) VALUES ($1) RETURNING id',
        [group_title],
      );
      groupId = newGroup.rows[0].id;
    }

    await pool.query(
      'UPDATE faqs SET group_id=$1, question=$2, answer=$3, media_url=$4 WHERE id=$5',
      [groupId, question, answer, media_url, id],
    );

    return { success: true, message: 'Updated successfully' };
  }

  // Delete FAQ
  async deleteFaq(id: string) {
    await pool.query('DELETE FROM faqs WHERE id = $1', [id]);
    return { success: true, message: 'Deleted successfully' };
  }
}
