import { DataTypes, QueryTypes } from "sequelize";
import type { Migration } from "@/electron/database/migration/umzug";

const TABLE = "ChatHistories";
const INDEX_NAME = "chat_histories_topic_id";
const MAX_TITLE_LENGTH = 50;

const getTitle = (text: string | null): string => {
  const title = Array.from((text || "").trim().replace(/\s+/g, " "))
    .slice(0, MAX_TITLE_LENGTH)
    .join("");
  return title || "Chat";
};

/**
 * Many topics per agent:
 * - adds ChatHistories.topicId (a new install already has it)
 * - the old chat of each agent becomes its first topic
 *
 * Every query needs a type: the database is opened with "nest", so a query
 * without a type is read as a SELECT and fails.
 */
export const up: Migration = async ({ context: sequelize }) => {
  const queryInterface = sequelize.getQueryInterface();
  const transaction = await sequelize.transaction();
  try {
    const columns = await queryInterface.describeTable(TABLE);
    if (!columns.topicId) {
      await queryInterface.addColumn(
        TABLE,
        "topicId",
        { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
        { transaction },
      );
    }
    await sequelize.query(
      `CREATE INDEX IF NOT EXISTS ${INDEX_NAME} ON ${TABLE} (topicId)`,
      { type: QueryTypes.RAW, transaction },
    );

    const listChat = await sequelize.query<{
      agentProfileId: number;
      firstAt: number;
      lastAt: number;
      lastId: number;
    }>(
      `SELECT agentProfileId, MIN(timestamp) AS firstAt, MAX(timestamp) AS lastAt, MAX(id) AS lastId
       FROM ${TABLE}
       WHERE platformChatId = 'KEEPER' AND agentProfileId IS NOT NULL
         AND topicId IS NULL AND isSummary = 0
       GROUP BY agentProfileId`,
      { type: QueryTypes.SELECT, transaction },
    );

    for (const chat of listChat) {
      const { agentProfileId, firstAt, lastAt, lastId } = chat;
      const [firstMessage] = await sequelize.query<{ content: string }>(
        `SELECT content FROM ${TABLE}
         WHERE platformChatId = 'KEEPER' AND agentProfileId = :agentProfileId
           AND role = 'human'
         ORDER BY id LIMIT 1`,
        {
          replacements: { agentProfileId },
          type: QueryTypes.SELECT,
          transaction,
        },
      );
      await sequelize.query(
        `INSERT INTO ChatTopics
           (agentProfileId, title, isTitleEdited, learnedUpTo, lastMessageAt, createdAt)
         VALUES (:agentProfileId, :title, 0, :lastId, :lastAt, :firstAt)`,
        {
          replacements: {
            agentProfileId,
            title: getTitle(firstMessage?.content || null),
            lastId,
            lastAt,
            firstAt,
          },
          type: QueryTypes.RAW,
          transaction,
        },
      );
      await sequelize.query(
        `UPDATE ${TABLE} SET topicId = last_insert_rowid()
         WHERE platformChatId = 'KEEPER' AND agentProfileId = :agentProfileId
           AND topicId IS NULL`,
        { replacements: { agentProfileId }, type: QueryTypes.RAW, transaction },
      );
    }

    await transaction.commit();
  } catch (err) {
    await transaction.rollback();
    // not saved as done, so it runs again at the next start
    throw err;
  }
};

export const down: Migration = async ({ context: _sequelize }) => {};
