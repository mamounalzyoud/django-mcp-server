# Example Django model with some issues for testing AI analysis

from django.db import models

class User(models.Model):
    username = models.CharField(max_length=100)
    email = models.EmailField()
    password = models.CharField(max_length=100)  # Security issue: plain text password!
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return self.username

class BlogPost(models.Model):
    title = models.CharField(max_length=200)
    content = models.TextField()
    author = models.ForeignKey(User, on_delete=models.CASCADE)
    # Missing: created_at, updated_at, slug
    # Missing: Meta class for ordering
    
    def get_comments(self):
        # Performance issue: N+1 query
        return [comment for comment in Comment.objects.filter(post=self)]

class Comment(models.Model):
    post = models.ForeignKey(BlogPost, on_delete=models.CASCADE)
    author = models.ForeignKey(User, on_delete=models.CASCADE)
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
