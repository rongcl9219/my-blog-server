import test from 'node:test';
import assert from 'node:assert/strict';
import {
    humpToSnake,
    snakeToHump,
    queryFieldFormat,
    updateFieldFormat
} from '../src/utils/stringFormat';

test('humpToSnake 转换驼峰并处理首字母大写与空白边界', () => {
    assert.equal(humpToSnake('articleTitle'), 'article_title');
    assert.equal(humpToSnake('classType'), 'class_type');
    assert.equal(humpToSnake('hits'), 'hits');
    assert.equal(humpToSnake('  articleTitle  '), 'article_title');
    assert.equal(humpToSnake('ArticleTitle'), '_article_title');
    assert.equal(humpToSnake('userID'), 'user_i_d');
    assert.equal(humpToSnake(''), '');
    assert.equal(humpToSnake('   '), '');
    assert.equal(humpToSnake(), '');
});

test('snakeToHump 转换下划线并处理空值、连续与首尾下划线', () => {
    assert.equal(snakeToHump('article_title'), 'articleTitle');
    assert.equal(snakeToHump('  article_title  '), 'articleTitle');
    assert.equal(snakeToHump('hits'), 'hits');
    assert.equal(snakeToHump(''), '');
    assert.equal(snakeToHump('   '), '');
    assert.equal(snakeToHump('_'), '');
    assert.equal(snakeToHump('__'), '');
    assert.equal(snakeToHump('user__name'), 'userName');
    assert.equal(snakeToHump('_user_name'), 'UserName');
    assert.equal(snakeToHump('user_name_'), 'userName');
    assert.equal(snakeToHump('USER_NAME'), 'USERNAME');
    assert.equal(snakeToHump(), '');
});

test('queryFieldFormat 生成带驼峰别名的查询字段', () => {
    assert.equal(queryFieldFormat('article_id'), 'article_id as articleId');
    assert.equal(queryFieldFormat('create_date'), 'create_date as createDate');
    assert.equal(queryFieldFormat('hits'), 'hits as hits');
    assert.equal(queryFieldFormat(''), ' as ');
});

test('updateFieldFormat 生成更新占位符并处理空字段', () => {
    assert.equal(updateFieldFormat('is_publish'), 'is_publish = ?');
    assert.equal(updateFieldFormat(''), ' = ?');
});

test('humpToSnake 处理单字符大写、数字、下划线与 Unicode 边界', () => {
    assert.equal(humpToSnake('A'), '_a');
    assert.equal(humpToSnake('aB'), 'a_b');
    assert.equal(humpToSnake('articleID2'), 'article_i_d2');
    assert.equal(humpToSnake('_articleTitle'), '_article_title');
    assert.equal(humpToSnake('已有Title'), '已有_title');
    assert.equal(humpToSnake('  A  '), '_a');
    assert.equal(humpToSnake('article_id'), 'article_id');
});

test('snakeToHump 处理单字符分段、数字与连续首尾下划线', () => {
    assert.equal(snakeToHump('a_b_c'), 'aBC');
    assert.equal(snakeToHump('article_1'), 'article1');
    assert.equal(snakeToHump('user_id_2'), 'userId2');
    assert.equal(snakeToHump('_a'), 'A');
    assert.equal(snakeToHump('__user__name__'), 'UserName');
});

test('queryFieldFormat 处理多段、连续与首尾下划线字段', () => {
    assert.equal(queryFieldFormat('create_date_time'), 'create_date_time as createDateTime');
    assert.equal(queryFieldFormat('user__name'), 'user__name as userName');
    assert.equal(queryFieldFormat('_id'), '_id as Id');
    assert.equal(queryFieldFormat('user_name_'), 'user_name_ as userName');
});
